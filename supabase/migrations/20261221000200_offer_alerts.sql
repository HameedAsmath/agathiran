-- =====================================================================
-- New volunteer offers: tell coordinators, and show "new offers" badges.
--   * request_interests.staff_seen_at — null until a coordinator opens the
--     request's Volunteers page (reset when someone offers again)
--   * every new offer notifies the coordinators who can manage volunteers for
--     that request's district (in-app bell; one per offer, no duplicates)
--   * new_offer_counts()  — per-request counts for badges (only requests the
--     caller may manage)
--   * mark_offers_seen()  — clears a request's badge
-- =====================================================================

-- New notification type for coordinators.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'new_request_nearby', 'allocation', 'allocation_cancelled', 'interest_confirmed', 'not_selected',
  'volunteer_withdrawal', 'mention', 'comment_reply', 'direct_message', 'announcement', 'urgent_request',
  'assignment_reminder', 'completion_update', 'account_approved', 'system', 'new_offer']));

alter table public.request_interests add column if not exists staff_seen_at timestamptz;
-- Offers that are no longer waiting don't count as new.
update public.request_interests set staff_seen_at = coalesce(updated_at, now())
 where status <> 'interested' and staff_seen_at is null;

-- A fresh offer (or an offer made again after withdrawing / not being chosen) is new.
create or replace function public.interest_mark_new()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'interested' and (tg_op = 'INSERT' or old.status is distinct from 'interested') then
    new.staff_seen_at := null;
  end if;
  return new;
end;
$$;
drop trigger if exists interest_mark_new on public.request_interests;
create trigger interest_mark_new before insert or update of status on public.request_interests
  for each row execute function public.interest_mark_new();

-- Notify the coordinators responsible for the request.
create or replace function public.interest_notify_staff()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.requests%rowtype;
  v_name text;
  v_waiting int;
  v_staff uuid;
begin
  if new.status <> 'interested' or (tg_op = 'UPDATE' and old.status = 'interested') then
    return null;
  end if;
  select * into r from public.requests where id = new.request_id;
  if r.id is null then return null; end if;
  select coalesce(nullif(display_name, ''), nullif(full_name, ''), 'A volunteer') into v_name
    from public.profiles where id = new.volunteer_id;
  select count(*) into v_waiting from public.request_interests
   where request_id = new.request_id and status = 'interested' and staff_seen_at is null;

  for v_staff in
    select p.id from public.profiles p
     where p.account_status = 'active'
       and p.id <> new.volunteer_id
       and exists (select 1 from public.user_roles ur where ur.user_id = p.id)
       and public.has_permission_in('allocations.manage', r.district_id, p.id)
  loop
    -- English fallback text; the app shows the translated template with {actor}/{request}.
    insert into public.notifications (user_id, type, title, body, link_path, request_id, actor_id, dedupe_key, params)
    values (
      v_staff, 'new_offer',
      left('New offer to help: ' || r.title, 200),
      left(coalesce(v_name, 'A volunteer') || ' offered to help. '
        || case when v_waiting = 1 then '1 new offer is waiting.' else v_waiting || ' new offers are waiting.' end, 1000),
      '/admin/requests/' || r.id::text || '/allocate',
      r.id, new.volunteer_id,
      'offer:' || new.id::text || ':' || public.today_ist()::text,
      jsonb_build_object('actor', left(coalesce(v_name, ''), 120), 'count', v_waiting::text))
    on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  end loop;
  return null;
end;
$$;
revoke execute on function public.interest_notify_staff() from public, anon, authenticated;
drop trigger if exists interest_notify_staff on public.request_interests;
create trigger interest_notify_staff after insert or update of status on public.request_interests
  for each row execute function public.interest_notify_staff();

-- Badge counts: new offers per request the caller can manage.
create or replace function public.new_offer_counts()
returns table (request_id uuid, offers integer)
language sql
stable
security definer
set search_path = ''
as $$
  select i.request_id, count(*)::int
    from public.request_interests i
    join public.requests r on r.id = i.request_id
   where i.status = 'interested'
     and i.staff_seen_at is null
     and r.deleted_at is null
     and r.status in ('published', 'awaiting_completion')
     and public.has_permission_in('allocations.manage', r.district_id)
   group by i.request_id;
$$;
revoke execute on function public.new_offer_counts() from public, anon;
grant execute on function public.new_offer_counts() to authenticated;

-- Opening a request's Volunteers page clears its badge.
create or replace function public.mark_offers_seen(p_request uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_district smallint;
  v_count int;
begin
  select district_id into v_district from public.requests where id = p_request;
  if not found or not public.has_permission_in('allocations.manage', v_district) then
    return 0;
  end if;
  update public.request_interests set staff_seen_at = now()
   where request_id = p_request and status = 'interested' and staff_seen_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.mark_offers_seen(uuid) from public, anon;
grant execute on function public.mark_offers_seen(uuid) to authenticated;
