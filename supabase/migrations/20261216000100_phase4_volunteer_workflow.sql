-- =====================================================================
-- Agathiran Trust — Phase 4: interest, allocation, withdrawal, completion
-- All state changes go through SECURITY DEFINER functions that lock the
-- affected rows, so two coordinators can never over-allocate a date.
-- =====================================================================

-- Small helper: today's date in India.
create or replace function public.today_ist()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- In-app notification helper (deduplicated). Email/push delivery is Phase 5.
create or replace function public.notify_user(p_user uuid, p_type text, p_title text, p_body text,
                                         p_link text, p_request uuid, p_dedupe text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, type, title, body, link_path, request_id, actor_id, dedupe_key)
  values (p_user, p_type, left(p_title, 200), left(p_body, 1000), p_link, p_request, auth.uid(), p_dedupe)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
$$;
revoke execute on function public.notify_user(uuid, text, text, text, text, uuid, text) from public, anon, authenticated;

-- Open/refresh an admin alert (one open alert per dedupe key).
create or replace function public.raise_alert(p_kind text, p_severity public.alert_severity, p_title text, p_body text,
                                              p_request uuid, p_user uuid, p_district smallint, p_dedupe text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_alerts (kind, severity, title, body, request_id, user_id, district_id, dedupe_key)
  values (p_kind, p_severity, left(p_title, 200), left(p_body, 1000), p_request, p_user, p_district, p_dedupe)
  on conflict (dedupe_key) where resolved_at is null
  do update set severity = excluded.severity, title = excluded.title, body = excluded.body, updated_at = now();
$$;
revoke execute on function public.raise_alert(text, public.alert_severity, text, text, uuid, uuid, smallint, text) from public, anon, authenticated;

-- Live (non-backup) allocations on a date.
create or replace function public.date_allocated_count(p_date uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from public.request_allocations a
          where a.request_date_id = p_date and a.status in ('proposed', 'accepted', 'withdrawal_requested', 'completed') and not a.is_backup)
       + (select count(*) from public.external_assignments e where e.request_date_id = p_date and e.cancelled_at is null);
$$;

/**
 * Keep interest outcomes in sync for one request:
 *  - interested volunteers whose chosen dates are ALL full become "not_selected"
 *    (shown kindly; they stay in the active pool) and get a thank-you notification;
 *  - if a spot re-opens, "not_selected" interests go back to "interested".
 */
create or replace function public.refresh_interest_outcomes(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec record;
  v_title text;
begin
  select title into v_title from public.requests where id = p_request;
  for rec in
    select i.id, i.volunteer_id, i.status,
           bool_and(public.date_allocated_count(d.id) >= coalesce(d.volunteers_needed, r.volunteers_needed)) as all_full
    from public.request_interests i
    join public.request_interest_dates idt on idt.interest_id = i.id
    join public.request_dates d on d.id = idt.request_date_id and d.status = 'scheduled'
    join public.requests r on r.id = i.request_id
    where i.request_id = p_request and i.status in ('interested', 'not_selected')
    group by i.id, i.volunteer_id, i.status
  loop
    if rec.all_full and rec.status = 'interested' then
      update public.request_interests set status = 'not_selected' where id = rec.id;
      perform public.notify_user(rec.volunteer_id, 'not_selected', 'Thank you for stepping forward!',
        'We truly appreciate your willingness to help with "' || v_title || '". We''ve arranged support for this requirement, but we''re keeping your interest in mind for upcoming opportunities. We hope to work with you soon!',
        '/opportunities', p_request, 'not_selected:' || rec.id::text);
    elsif not rec.all_full and rec.status = 'not_selected' then
      update public.request_interests set status = 'interested' where id = rec.id;
    end if;
  end loop;
end;
$$;
revoke execute on function public.refresh_interest_outcomes(uuid) from public, anon, authenticated;

-- =====================================================================
-- Volunteer: show interest (for selected dates) / withdraw interest
-- =====================================================================
create or replace function public.express_interest(p_request uuid, p_date_ids uuid[], p_message text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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
  if r.trusted_only and not exists (select 1 from public.volunteer_profiles v where v.user_id = v_uid and v.verification_status = 'verified') then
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
$$;

create or replace function public.withdraw_interest(p_request uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  update public.request_interests
     set status = 'withdrawn', withdrawn_at = now(), withdraw_reason = left(p_reason, 500)
   where request_id = p_request and volunteer_id = v_uid and status in ('interested', 'not_selected');
  if not found then
    raise exception 'not_withdrawable' using errcode = '22023';
  end if;
  insert into public.user_activity_events (user_id, event_type, request_id) values (v_uid, 'interest_withdrawn', p_request);
end;
$$;

-- =====================================================================
-- Coordinator: allocate / cancel allocation
-- =====================================================================
create or replace function public.allocate_volunteer(p_date uuid, p_volunteer uuid, p_backup boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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
  if r.trusted_only and not exists (select 1 from public.volunteer_profiles v where v.user_id = p_volunteer and v.verification_status = 'verified') then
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
$$;

create or replace function public.cancel_allocation(p_allocation uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.request_allocations%rowtype;
  r public.requests%rowtype;
begin
  select * into a from public.request_allocations where id = p_allocation for update;
  if a.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into r from public.requests where id = a.request_id;
  if not public.has_permission_in('allocations.manage', r.district_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if a.status not in ('proposed', 'accepted', 'withdrawal_requested') then
    raise exception 'invalid_transition' using errcode = '22023';
  end if;
  update public.request_allocations set status = 'cancelled_by_admin', decline_reason = left(p_reason, 500) where id = p_allocation;
  update public.request_interests set status = 'interested'
   where id = a.interest_id and not exists (select 1 from public.request_allocations x where x.interest_id = a.interest_id and x.status in ('proposed', 'accepted'));
  perform public.notify_user(a.volunteer_id, 'allocation_cancelled', 'An assignment has changed',
    'Your assignment for "' || r.title || '" is no longer needed. Thank you so much for being ready to help.',
    '/dashboard', r.id, 'alloc_cancel:' || a.id::text);
  perform public.write_audit('cancel_allocation', 'request_allocations', a.id::text, coalesce(p_reason, 'Cancelled by coordinator'));
  perform public.refresh_interest_outcomes(r.id);
end;
$$;

-- =====================================================================
-- Volunteer: accept / decline an allocation, request withdrawal
-- =====================================================================
create or replace function public.respond_allocation(p_allocation uuid, p_accept boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.request_allocations%rowtype;
  r public.requests%rowtype;
begin
  select * into a from public.request_allocations where id = p_allocation and volunteer_id = auth.uid() for update;
  if a.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if a.status <> 'proposed' then raise exception 'invalid_transition' using errcode = '22023'; end if;
  select * into r from public.requests where id = a.request_id;

  update public.request_allocations
     set status = case when p_accept then 'accepted'::public.allocation_status else 'declined'::public.allocation_status end,
         responded_at = now(), decline_reason = case when p_accept then null else left(p_reason, 500) end
   where id = p_allocation;
  insert into public.user_activity_events (user_id, event_type, request_id)
  values (auth.uid(), case when p_accept then 'allocation_accepted' else 'allocation_declined' end, r.id);

  if not p_accept then
    if a.allocated_by is not null then
      perform public.notify_user(a.allocated_by, 'volunteer_withdrawal', 'A volunteer can''t make it',
        'A volunteer declined their assignment for "' || r.title || '". Please choose someone else.',
        '/admin/requests/' || r.id::text || '/allocate', r.id, 'declined:' || a.id::text);
    end if;
    perform public.refresh_interest_outcomes(r.id);
  end if;
end;
$$;

create or replace function public.request_withdrawal(p_allocation uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.request_allocations%rowtype;
  d public.request_dates%rowtype;
  r public.requests%rowtype;
  v_hours numeric;
  v_late_limit int;
  v_late boolean;
begin
  select * into a from public.request_allocations where id = p_allocation and volunteer_id = auth.uid() for update;
  if a.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if a.status <> 'accepted' then raise exception 'invalid_transition' using errcode = '22023'; end if;
  select * into d from public.request_dates where id = a.request_date_id;
  select * into r from public.requests where id = a.request_id;

  v_hours := extract(epoch from ((d.on_date + coalesce(d.start_time, r.default_start_time, '09:00'::time)) at time zone 'Asia/Kolkata' - now())) / 3600;
  select coalesce((value #>> '{}')::int, 48) into v_late_limit from public.app_settings where key = 'alerts.late_withdrawal_hours';
  v_late := v_hours < coalesce(v_late_limit, 48);

  update public.request_allocations set status = 'withdrawal_requested' where id = p_allocation;
  insert into public.allocation_withdrawals (allocation_id, volunteer_id, reason, hours_before_event, is_late)
  values (p_allocation, auth.uid(), left(p_reason, 500), round(v_hours, 1), v_late);

  perform public.raise_alert(case when v_late then 'late_withdrawal' else 'withdrawal_request' end,
    case when v_late then 'urgent'::public.alert_severity else 'warning'::public.alert_severity end,
    'Volunteer asked to withdraw: ' || r.title,
    'For ' || to_char(d.on_date, 'DD Mon') || case when v_late then ' — less than ' || v_late_limit || ' hours away. Please find a replacement.' else '.' end,
    r.id, auth.uid(), r.district_id, 'withdraw:' || a.id::text);
  if a.allocated_by is not null then
    perform public.notify_user(a.allocated_by, 'volunteer_withdrawal', 'A volunteer asked to withdraw',
      '"' || r.title || '" on ' || to_char(d.on_date, 'DD Mon') || '.', '/admin/requests/' || r.id::text || '/allocate', r.id, 'withdraw:' || a.id::text);
  end if;
end;
$$;

create or replace function public.decide_withdrawal(p_withdrawal uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.allocation_withdrawals%rowtype;
  a public.request_allocations%rowtype;
  r public.requests%rowtype;
begin
  select * into w from public.allocation_withdrawals where id = p_withdrawal and decided_at is null for update;
  if w.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into a from public.request_allocations where id = w.allocation_id for update;
  select * into r from public.requests where id = a.request_id;
  if not public.has_permission_in('allocations.manage', r.district_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  update public.allocation_withdrawals
     set decided_by = auth.uid(), decided_at = now(), decision = case when p_approve then 'approved' else 'declined' end,
         decision_note = left(p_note, 500)
   where id = p_withdrawal;
  update public.request_allocations set status = case when p_approve then 'withdrawn'::public.allocation_status else 'accepted'::public.allocation_status end
   where id = a.id;
  update public.admin_alerts set resolved_at = now(), resolved_by = auth.uid()
   where dedupe_key = 'withdraw:' || a.id::text and resolved_at is null;
  perform public.notify_user(a.volunteer_id, 'allocation_cancelled',
    case when p_approve then 'Your withdrawal is confirmed' else 'About your withdrawal request' end,
    case when p_approve then 'No problem — thank you for letting us know early. We hope to see you on another request soon.'
         else coalesce(p_note, 'A coordinator will contact you about this assignment.') end,
    '/dashboard', r.id, 'withdraw_decided:' || w.id::text);
  perform public.write_audit('decide_withdrawal', 'allocation_withdrawals', w.id::text, case when p_approve then 'Approved' else 'Declined' end);
  if p_approve then perform public.refresh_interest_outcomes(r.id); end if;
end;
$$;

-- =====================================================================
-- Outside-the-platform assignments (fill a spot, not counted as allocations)
-- =====================================================================
create or replace function public.record_external_assignment(p_date uuid, p_name text, p_phone text default null, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.request_dates%rowtype;
  r public.requests%rowtype;
  v_id uuid;
begin
  select * into d from public.request_dates where id = p_date for update;
  if d.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into r from public.requests where id = d.request_id;
  if not public.has_permission_in('external_assignments.manage', r.district_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if public.date_allocated_count(p_date) >= coalesce(d.volunteers_needed, r.volunteers_needed) then
    raise exception 'date_full' using errcode = '22023';
  end if;
  insert into public.external_assignments (request_id, request_date_id, person_name, person_phone, notes, recorded_by)
  values (r.id, p_date, trim(p_name), nullif(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), ''), left(p_notes, 500), auth.uid())
  returning id into v_id;
  perform public.refresh_interest_outcomes(r.id);
  return v_id;
end;
$$;

create or replace function public.cancel_external_assignment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.external_assignments%rowtype;
begin
  select * into e from public.external_assignments where id = p_id and cancelled_at is null for update;
  if e.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.has_permission_in('external_assignments.manage', (select district_id from public.requests where id = e.request_id)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.external_assignments set cancelled_at = now() where id = p_id;
  perform public.refresh_interest_outcomes(e.request_id);
end;
$$;

-- =====================================================================
-- Completion confirmation (after the dates pass)
-- =====================================================================
create or replace function public.confirm_completion(p_request uuid, p_completed boolean, p_reason text default null,
                                                     p_no_show uuid[] default '{}', p_people_helped smallint default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.requests%rowtype;
  rec record;
begin
  select * into r from public.requests where id = p_request for update;
  if r.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not public.has_permission_in('requests.complete', r.district_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if not (r.status = 'awaiting_completion' or (r.status = 'published' and r.last_date < public.today_ist())) then
    raise exception 'not_ready' using errcode = '22023';
  end if;
  if not p_completed and length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'reason_required' using errcode = '22023';
  end if;

  update public.request_allocations
     set status = case when id = any (coalesce(p_no_show, '{}')) then 'no_show'::public.allocation_status
                       when p_completed then 'completed'::public.allocation_status
                       else status end
   where request_id = p_request and status = 'accepted';
  update public.request_dates set status = case when p_completed then 'completed'::public.request_date_status else 'not_completed'::public.request_date_status end
   where request_id = p_request and status = 'scheduled';

  insert into public.request_completion_records (request_id, outcome, reason, people_helped, confirmed_by)
  values (p_request, case when p_completed then 'completed' else 'not_completed' end, left(p_reason, 1000), p_people_helped, auth.uid());

  perform set_config('agathiran.privileged', 'on', true);
  update public.requests set status = case when p_completed then 'completed'::public.request_status else 'not_completed'::public.request_status end,
         closed_at = now(), closed_by = auth.uid()
   where id = p_request;
  perform set_config('agathiran.privileged', 'off', true);

  update public.admin_alerts set resolved_at = now(), resolved_by = auth.uid()
   where request_id = p_request and resolved_at is null;

  if p_completed then
    for rec in select distinct volunteer_id from public.request_allocations where request_id = p_request and status = 'completed'
    loop
      insert into public.user_activity_events (user_id, event_type, request_id) values (rec.volunteer_id, 'assignment_completed', p_request);
      perform public.notify_user(rec.volunteer_id, 'completion_update', 'Thank you for helping!',
        'Your help with "' || r.title || '" made a real difference. Thank you from all of us at Agathiran Trust.',
        '/dashboard', p_request, 'completed:' || p_request::text);
    end loop;
  end if;
  perform public.write_audit('confirm_completion', 'requests', p_request::text, case when p_completed then 'Completed' else 'Not completed: ' || p_reason end);
end;
$$;

-- =====================================================================
-- Matching: suggested volunteers for one date (coordinators only)
-- =====================================================================
create or replace function public.suggest_volunteers(p_date uuid, p_limit int default 40)
returns table (
  user_id uuid, full_name text, area text, district_en text, verified boolean, gender text,
  interested boolean, interest_message text, location_match boolean, category_match boolean, language_match boolean,
  day_match boolean, completed_count int, withdrawal_count int, no_show_count int, already_allocated boolean, score int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  d public.request_dates%rowtype;
  r public.requests%rowtype;
  v_lang text;
  v_dow int;
begin
  select * into d from public.request_dates where id = p_date;
  select * into r from public.requests where id = d.request_id;
  if r.id is null or not (public.has_permission_in('allocations.manage', r.district_id) or public.has_permission_in('interests.view', r.district_id)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  v_lang := coalesce(d.writing_language, r.writing_language);
  v_dow := extract(dow from d.on_date)::int;

  return query
  with c as (
    select p.id, p.full_name, v.area, dist.name_en, v.verification_status = 'verified' as verified, v.gender,
      exists (select 1 from public.request_interests i join public.request_interest_dates idt on idt.interest_id = i.id
              where i.request_id = r.id and i.volunteer_id = p.id and idt.request_date_id = d.id and i.status <> 'withdrawn') as interested,
      (select i.message from public.request_interests i where i.request_id = r.id and i.volunteer_id = p.id) as msg,
      (v.district_id = r.district_id
        or exists (select 1 from public.volunteer_districts vd where vd.user_id = p.id and vd.district_id = r.district_id)
        or exists (select 1 from public.volunteer_locations vl where vl.user_id = p.id and vl.location_id = r.location_id)) as loc,
      (coalesce(v.can_help_anything, false) or exists (select 1 from public.volunteer_categories vc where vc.user_id = p.id and vc.category_id = r.category_id)) as cat,
      (v_lang is null or exists (select 1 from public.volunteer_languages vl2 where vl2.user_id = p.id and vl2.language_code = v_lang)) as lang,
      (coalesce(v.available_any_day, false) or v_dow = any (coalesce(v.available_weekdays, '{}'))) as day,
      (select count(*) from public.request_allocations a where a.volunteer_id = p.id and a.status = 'completed')::int as done,
      (select count(*) from public.allocation_withdrawals w where w.volunteer_id = p.id)::int as wd,
      (select count(*) from public.request_allocations a where a.volunteer_id = p.id and a.status = 'no_show')::int as ns,
      exists (select 1 from public.request_allocations a where a.request_date_id = d.id and a.volunteer_id = p.id
              and a.status in ('proposed', 'accepted', 'withdrawal_requested', 'completed')) as alloc
    from public.profiles p
    join public.volunteer_profiles v on v.user_id = p.id
    left join public.districts dist on dist.id = v.district_id
    where p.account_status = 'active'
      and exists (select 1 from public.user_roles ur join public.roles ro on ro.id = ur.role_id where ur.user_id = p.id and ro.key = 'volunteer')
  )
  select c.id, c.full_name, c.area, c.name_en, coalesce(c.verified, false), c.gender, c.interested, c.msg, c.loc, c.cat, c.lang, c.day,
         c.done, c.wd, c.ns, c.alloc,
         (case when c.interested then 50 else 0 end + case when c.loc then 20 else 0 end + case when c.cat then 15 else 0 end
          + case when c.lang then 10 else 0 end + case when c.day then 5 else 0 end + case when c.verified then 5 else 0 end
          + least(c.done * 2, 20) - c.wd * 5 - c.ns * 10)::int as score
  from c
  where c.interested or (c.loc and c.cat)
  order by c.alloc desc, score desc, c.full_name
  limit least(greatest(p_limit, 1), 100);
end;
$$;

-- Contact details for a volunteer's own accepted assignment (if the coordinator allowed sharing).
create or replace function public.my_assignment_contact(p_allocation uuid)
returns table (contact_name text, contact_phone text)
language sql
stable
security definer
set search_path = ''
as $$
  select pd.contact_name, pd.contact_phone
  from public.request_allocations a
  join public.request_private_details pd on pd.request_id = a.request_id and pd.share_contact_with_allocated
  where a.id = p_allocation and a.volunteer_id = auth.uid() and a.status = 'accepted';
$$;

-- =====================================================================
-- Scheduled lifecycle job: transitions + alerts + document retention.
-- =====================================================================
create or replace function public.run_lifecycle()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := public.today_ist();
  v_days int;
  v_low_hours int;
  v_moved int := 0;
  v_docs int := 0;
  rec record;
begin
  select coalesce((value #>> '{}')::int, 2) into v_days from public.app_settings where key = 'alerts.unfilled_days_before';
  select coalesce((value #>> '{}')::int, 48) into v_low_hours from public.app_settings where key = 'alerts.low_interest_hours';

  -- 1. Requests whose last date has passed need a completion check (never auto-"past").
  perform set_config('agathiran.privileged', 'on', true);
  with moved as (
    update public.requests set status = 'awaiting_completion'
     where status = 'published' and deleted_at is null and last_date < v_today
    returning id, title, district_id
  )
  select count(*) into v_moved from moved;
  perform set_config('agathiran.privileged', 'off', true);

  for rec in select id, title, district_id from public.requests where status = 'awaiting_completion' loop
    perform public.raise_alert('awaiting_completion', 'warning', 'Please confirm: ' || rec.title,
      'The dates have passed. Was the help given?', rec.id, null, rec.district_id, 'complete:' || rec.id::text);
  end loop;

  -- 2. Dates coming up soon that still need volunteers.
  for rec in
    select r.id, r.title, r.district_id, d.id as date_id, d.on_date,
           coalesce(d.volunteers_needed, r.volunteers_needed) as needed, public.date_allocated_count(d.id) as filled
    from public.request_dates d join public.requests r on r.id = d.request_id
    where r.status = 'published' and d.status = 'scheduled' and d.on_date between v_today and v_today + v_days
  loop
    if rec.filled < rec.needed then
      perform public.raise_alert('request_needs_volunteers', 'urgent', 'Volunteers needed soon: ' || rec.title,
        to_char(rec.on_date, 'DD Mon') || ' — only ' || rec.filled || ' of ' || rec.needed || ' places filled.',
        rec.id, null, rec.district_id, 'unfilled:' || rec.date_id::text);
    else
      update public.admin_alerts set resolved_at = now() where dedupe_key = 'unfilled:' || rec.date_id::text and resolved_at is null;
    end if;
  end loop;

  -- 3. Published a while ago but nobody has offered yet.
  for rec in
    select r.id, r.title, r.district_id from public.requests r
    where r.status = 'published' and r.published_at < now() - make_interval(hours => v_low_hours)
      and not exists (select 1 from public.request_interests i where i.request_id = r.id)
  loop
    perform public.raise_alert('request_low_interest', 'warning', 'No interest yet: ' || rec.title,
      'Consider sharing the poster or messaging volunteers nearby.', rec.id, null, rec.district_id, 'lowinterest:' || rec.id::text);
  end loop;
  update public.admin_alerts a set resolved_at = now()
   where a.kind = 'request_low_interest' and a.resolved_at is null
     and exists (select 1 from public.request_interests i where i.request_id = a.request_id);

  -- 4. Pending approvals summary.
  if exists (select 1 from public.profiles where account_status = 'pending' and onboarding_done_at is not null) then
    perform public.raise_alert('pending_approvals', 'info', 'Volunteers waiting for approval',
      (select count(*) from public.profiles where account_status = 'pending' and onboarding_done_at is not null)::text || ' people have finished their profile.',
      null, null, null, 'pending_approvals');
  else
    update public.admin_alerts set resolved_at = now() where dedupe_key = 'pending_approvals' and resolved_at is null;
  end if;

  -- 5. Document retention: hide expired documents (files are removed by the server job).
  with expired as (
    update public.uploaded_documents set deleted_at = now()
     where deleted_at is null and retain_until is not null and retain_until < v_today
    returning id
  )
  select count(*) into v_docs from expired;

  return jsonb_build_object('moved_to_completion', v_moved, 'documents_expired', v_docs, 'ran_at', now());
end;
$$;
revoke execute on function public.run_lifecycle() from public, anon, authenticated;

-- Run every 30 minutes (pg_cron is available on Supabase Free).
create extension if not exists pg_cron;
select cron.schedule('agathiran-lifecycle', '*/30 * * * *', $$select public.run_lifecycle()$$);

-- Grants for the user-facing functions.
do $$
declare f text;
begin
  foreach f in array array[
    'express_interest(uuid, uuid[], text)', 'withdraw_interest(uuid, text)',
    'allocate_volunteer(uuid, uuid, boolean)', 'cancel_allocation(uuid, text)',
    'respond_allocation(uuid, boolean, text)', 'request_withdrawal(uuid, text)', 'decide_withdrawal(uuid, boolean, text)',
    'record_external_assignment(uuid, text, text, text)', 'cancel_external_assignment(uuid)',
    'confirm_completion(uuid, boolean, text, uuid[], smallint)', 'suggest_volunteers(uuid, integer)',
    'my_assignment_contact(uuid)', 'date_allocated_count(uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
