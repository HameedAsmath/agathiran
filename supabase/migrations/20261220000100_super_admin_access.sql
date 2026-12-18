-- =====================================================================
-- Super Admin has full access "out of bounds": volunteer verification never limits them.
--   * is_trusted_volunteer(): verified address proof, OR a Super Admin
--   * used by express_interest and allocate_volunteer for "verified volunteers only" requests
-- (Permissions were already unlimited: has_permission() is true for Super Admins.)
-- =====================================================================

create or replace function public.is_trusted_volunteer(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_super_admin(uid)
      or exists (select 1 from public.volunteer_profiles v where v.user_id = uid and v.verification_status = 'verified');
$$;
revoke execute on function public.is_trusted_volunteer(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.express_interest(p_request uuid, p_date_ids uuid[], p_message text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  r public.requests%rowtype;
  v_interest uuid;
  v_valid int;
begin
  if v_uid is null or not public.is_active_member(v_uid) then
    raise exception 'not_active' using errcode = '42501';
  end if;
  select * into r from public.requests where id = p_request and status = 'published' and deleted_at is null;
  if r.id is null then
    raise exception 'not_open' using errcode = '22023';
  end if;
  if r.trusted_only and not public.is_trusted_volunteer(v_uid) then
    raise exception 'verified_only' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_date_ids), 0) = 0 then
    raise exception 'no_dates' using errcode = '22023';
  end if;
  select count(*) into v_valid from public.request_dates d
   where d.id = any (p_date_ids) and d.request_id = p_request and d.status = 'scheduled' and d.on_date >= public.today_ist();
  if v_valid <> cardinality(p_date_ids) then
    raise exception 'invalid_dates' using errcode = '22023';
  end if;

  insert into public.request_interests (request_id, volunteer_id, status, message, acknowledged_reminder)
  values (p_request, v_uid, 'interested', left(p_message, 500), true)
  on conflict (request_id, volunteer_id) do update
    set status = case when public.request_interests.status in ('withdrawn', 'not_selected') then 'interested'::public.interest_status
                      else public.request_interests.status end,
        message = coalesce(excluded.message, public.request_interests.message),
        withdrawn_at = null, withdraw_reason = null, acknowledged_reminder = true
  returning id into v_interest;

  delete from public.request_interest_dates where interest_id = v_interest;
  insert into public.request_interest_dates (interest_id, request_date_id)
  select v_interest, unnest(p_date_ids);

  insert into public.user_activity_events (user_id, event_type, request_id) values (v_uid, 'interest_submitted', p_request);
  perform public.notify_user(v_uid, 'interest_confirmed', 'Thank you for offering to help!',
    'We''ve received your interest in "' || r.title || '". A coordinator will confirm the details with you.',
    '/dashboard', p_request, 'interest:' || v_interest::text || ':' || extract(epoch from now())::bigint::text);
  perform public.refresh_interest_outcomes(p_request);
  return v_interest;
end;
$function$;

CREATE OR REPLACE FUNCTION public.allocate_volunteer(p_date uuid, p_volunteer uuid, p_backup boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  d public.request_dates%rowtype;
  r public.requests%rowtype;
  v_needed int;
  v_alloc uuid;
  v_interest uuid;
begin
  -- Row lock on the date serialises concurrent allocations (no over-allocation).
  select * into d from public.request_dates where id = p_date for update;
  if d.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into r from public.requests where id = d.request_id;
  if not public.has_permission_in('allocations.manage', r.district_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if r.status not in ('published', 'awaiting_completion') or d.status <> 'scheduled' then
    raise exception 'not_open' using errcode = '22023';
  end if;
  if not public.is_active_member(p_volunteer) then
    raise exception 'volunteer_inactive' using errcode = '22023';
  end if;
  if r.trusted_only and not public.is_trusted_volunteer(p_volunteer) then
    raise exception 'verified_only' using errcode = '22023';
  end if;
  v_needed := coalesce(d.volunteers_needed, r.volunteers_needed);
  if not p_backup and public.date_allocated_count(p_date) >= v_needed then
    raise exception 'date_full' using errcode = '22023';
  end if;

  select id into v_interest from public.request_interests where request_id = r.id and volunteer_id = p_volunteer;

  begin
    insert into public.request_allocations (request_id, request_date_id, volunteer_id, interest_id, status, is_backup, allocated_by)
    values (r.id, p_date, p_volunteer, v_interest, 'proposed', p_backup, auth.uid())
    returning id into v_alloc;
  exception when unique_violation then
    raise exception 'already_allocated' using errcode = '22023';
  end;

  if v_interest is not null then
    update public.request_interests set status = 'allocated' where id = v_interest;
  end if;

  perform public.notify_user(p_volunteer, 'allocation', 'You''ve been chosen to help!',
    'Please confirm you can help with "' || r.title || '" on ' || to_char(d.on_date, 'DD Mon YYYY') || '.',
    '/dashboard', r.id, 'alloc:' || v_alloc::text);
  perform public.write_audit('allocate_volunteer', 'request_allocations', v_alloc::text,
    'Allocated for ' || to_char(d.on_date, 'YYYY-MM-DD') || case when p_backup then ' (backup)' else '' end);
  perform public.refresh_interest_outcomes(r.id);
  return v_alloc;
end;
$function$;
