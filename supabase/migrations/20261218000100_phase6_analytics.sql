-- =====================================================================
-- Phase 6 — Analytics & engagement
--   * activity events for the remaining actions (accept/decline, profile, onboarding)
--   * engagement classification with Super-Admin-editable thresholds (daily cron)
--   * volunteer engagement report (server-side filters, segments, sorting, paging)
--   * analytics overview (users, requests, volunteers, login vs engagement, trends,
--     needs-attention list) — scoped to the districts the viewer may see
--   * suspicious-user flag RPCs (audited; never change status or eligibility)
--   * matching requests for the volunteer dashboard
-- =====================================================================

-- ---------------------------------------------------------------------
-- Settings helper
-- ---------------------------------------------------------------------
create or replace function public.setting_int(p_key text, p_default int)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case when jsonb_typeof(s.value) = 'number' then (s.value)::text::int
                 when jsonb_typeof(s.value) = 'string' and (s.value #>> '{}') ~ '^\d{1,5}$' then (s.value #>> '{}')::int
            end
       from public.app_settings s where s.key = p_key),
    p_default);
$$;

-- ---------------------------------------------------------------------
-- Activity events written by triggers (so every path is covered)
-- ---------------------------------------------------------------------
create or replace function public.log_allocation_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request uuid;
begin
  if new.status is not distinct from old.status or new.status not in ('accepted', 'declined') then
    return new;
  end if;
  select d.request_id into v_request from public.request_dates d where d.id = new.request_date_id;
  insert into public.user_activity_events (user_id, event_type, request_id)
  values (new.volunteer_id, case when new.status = 'accepted' then 'allocation_accepted' else 'allocation_declined' end, v_request);
  return new;
end;
$$;

drop trigger if exists request_allocations_activity on public.request_allocations;
create trigger request_allocations_activity after update of status on public.request_allocations
  for each row execute function public.log_allocation_activity();

-- Profile edits: at most one event per 6 hours (autosaves must not inflate engagement).
create or replace function public.log_profile_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.user_activity_events e
     where e.user_id = new.user_id and e.event_type = 'profile_updated' and e.created_at > now() - interval '6 hours'
  ) then
    insert into public.user_activity_events (user_id, event_type) values (new.user_id, 'profile_updated');
  end if;
  return new;
end;
$$;

drop trigger if exists volunteer_profiles_activity on public.volunteer_profiles;
create trigger volunteer_profiles_activity after update on public.volunteer_profiles
  for each row execute function public.log_profile_activity();

create or replace function public.log_onboarding_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.onboarding_done_at is null and new.onboarding_done_at is not null then
    insert into public.user_activity_events (user_id, event_type) values (new.id, 'onboarding_completed');
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_onboarding_activity on public.profiles;
create trigger profiles_onboarding_activity after update of onboarding_done_at on public.profiles
  for each row execute function public.log_onboarding_activity();

revoke execute on function public.log_allocation_activity() from public, anon, authenticated;
revoke execute on function public.log_profile_activity() from public, anon, authenticated;
revoke execute on function public.log_onboarding_activity() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Engagement snapshot: one row per volunteer with every metric + computed level.
-- Login activity and contribution are kept as separate columns on purpose.
-- Internal (no grant) — exposed through the permission-checked report below.
-- ---------------------------------------------------------------------
create or replace function public.engagement_snapshot()
returns table (
  user_id uuid, account_status public.account_status, approved_at timestamptz, created_at timestamptz,
  last_login_at timestamptz, last_seen_at timestamptz, login_count int, sessions_30d int,
  last_meaningful_at timestamptz, last_interest_at timestamptz,
  interests_total int, allocations_accepted int, assignments_completed int, withdrawals_total int,
  recent_helps int, computed_level public.engagement_level
)
language sql
stable
security definer
set search_path = ''
as $$
  with cfg as (
    select public.setting_int('engagement.new_days', 14)          as new_days,
           public.setting_int('engagement.no_login_days', 30)     as no_login_days,
           public.setting_int('engagement.no_activity_days', 60)  as no_activity_days,
           public.setting_int('engagement.no_interest_days', 90)  as no_interest_days
  ),
  vols as (
    select p.* from public.profiles p
     where exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
                    where ur.user_id = p.id and r.key = 'volunteer')
  ),
  m as (
    select v.id, v.account_status, v.approved_at, v.created_at, v.last_login_at, v.last_seen_at, v.login_count,
      (select count(*) from public.user_login_sessions s where s.user_id = v.id and s.started_at > now() - interval '30 days')::int as sessions_30d,
      (select max(e.created_at) from public.user_activity_events e
        where e.user_id = v.id and e.event_type not in ('request_viewed', 'request_opened')) as last_meaningful_at,
      (select max(i.created_at) from public.request_interests i where i.volunteer_id = v.id) as last_interest_at,
      (select count(*) from public.request_interests i where i.volunteer_id = v.id)::int as interests_total,
      (select count(*) from public.request_allocations a where a.volunteer_id = v.id and a.status in ('accepted', 'completed'))::int as allocations_accepted,
      (select count(*) from public.request_allocations a where a.volunteer_id = v.id and a.status = 'completed')::int as assignments_completed,
      (select count(*) from public.allocation_withdrawals w where w.volunteer_id = v.id)::int as withdrawals_total,
      (select count(*) from public.request_allocations a join public.request_dates d on d.id = a.request_date_id, cfg
        where a.volunteer_id = v.id and a.status in ('accepted', 'completed')
          and d.on_date >= public.today_ist() - cfg.no_interest_days)::int as recent_helps
    from vols v
  )
  select m.id, m.account_status, m.approved_at, m.created_at, m.last_login_at, m.last_seen_at, m.login_count, m.sessions_30d,
         m.last_meaningful_at, m.last_interest_at, m.interests_total, m.allocations_accepted, m.assignments_completed,
         m.withdrawals_total, m.recent_helps,
         case
           when m.account_status = 'archived' then 'archived'
           when m.account_status = 'pending' then 'new'
           when m.account_status = 'disabled' then 'inactive'
           when coalesce(m.approved_at, m.created_at) > now() - make_interval(days => cfg.new_days) then 'new'
           when coalesce(m.last_meaningful_at, coalesce(m.approved_at, m.created_at)) < now() - make_interval(days => cfg.no_activity_days)
            and coalesce(greatest(m.last_seen_at, m.last_login_at), coalesce(m.approved_at, m.created_at)) < now() - make_interval(days => cfg.no_login_days)
             then 'inactive'
           when m.recent_helps > 0 then 'engaged'
           when coalesce(greatest(m.last_seen_at, m.last_login_at), coalesce(m.approved_at, m.created_at)) < now() - make_interval(days => cfg.no_login_days)
             or coalesce(m.last_interest_at, coalesce(m.approved_at, m.created_at)) < now() - make_interval(days => cfg.no_interest_days)
             then 'low_engagement'
           else 'active'
         end::public.engagement_level
  from m, cfg;
$$;
revoke execute on function public.engagement_snapshot() from public, anon, authenticated;

-- Store the computed level on profiles (used by filters everywhere). Daily via cron,
-- or on demand by someone with settings.manage after changing thresholds.
create or replace function public.refresh_engagement_levels()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed int;
  v_inactive int;
begin
  if auth.uid() is not null and not public.has_permission('settings.manage') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform set_config('agathiran.privileged', 'on', true);
  update public.profiles p
     set engagement_level = s.computed_level
    from public.engagement_snapshot() s
   where s.user_id = p.id and p.engagement_level is distinct from s.computed_level;
  get diagnostics v_changed = row_count;

  -- Weekly heads-up for coordinators (deduplicated per ISO week).
  select count(*) into v_inactive from public.profiles where engagement_level = 'inactive' and account_status = 'active';
  if v_inactive > 0 then
    perform public.raise_alert('inactive_users', 'info',
      format('%s volunteers are inactive', v_inactive),
      'Consider a friendly check-in message, or archive volunteers who have moved on (history is kept).',
      null, null, null, 'inactive_users:' || to_char(public.today_ist(), 'IYYY-IW'));
  end if;
  return v_changed;
end;
$$;
revoke execute on function public.refresh_engagement_levels() from public, anon;
grant execute on function public.refresh_engagement_levels() to authenticated;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'agathiran-engagement') then
    perform cron.unschedule('agathiran-engagement');
  end if;
  -- 02:30 IST daily
  perform cron.schedule('agathiran-engagement', '0 21 * * *', 'select public.refresh_engagement_levels()');
end;
$$;

-- Districts the current user may see analytics for (null = all).
create or replace function public.analytics_scope()
returns smallint[]
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.has_permission_in('analytics.view', null) then null
    else coalesce(
      (select array_agg(distinct ur.scope_district_id)
         from public.user_roles ur
         join public.roles r on r.id = ur.role_id and r.deleted_at is null
         join public.role_permissions rp on rp.role_id = r.id and rp.permission_key = 'analytics.view'
        where ur.user_id = auth.uid() and ur.scope_district_id is not null),
      '{}'::smallint[]) || coalesce(
      (select array_agg(distinct up.scope_district_id) from public.user_permissions up
        where up.user_id = auth.uid() and up.permission_key = 'analytics.view' and up.scope_district_id is not null),
      '{}'::smallint[])
  end;
$$;
revoke execute on function public.analytics_scope() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Volunteer engagement report
-- ---------------------------------------------------------------------
create or replace function public.volunteer_engagement_report(
  p_search    text default null,
  p_segment   text default 'all',
  p_levels    public.engagement_level[] default null,
  p_districts smallint[] default null,
  p_languages text[] default null,
  p_categories smallint[] default null,
  p_tags      uuid[] default null,
  p_tag_mode  text default 'all',
  p_sort      text default 'last_meaningful_desc',
  p_limit     int default 25,
  p_offset    int default 0
)
returns table (
  user_id uuid, full_name text, email text, district_id smallint, account_status public.account_status,
  engagement_level public.engagement_level, approved_at timestamptz, last_login_at timestamptz, last_seen_at timestamptz,
  login_count int, sessions_30d int, last_meaningful_at timestamptz, last_interest_at timestamptz,
  interests_total int, allocations_accepted int, assignments_completed int, withdrawals_total int, total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_scope smallint[];
  v_contact boolean := public.has_permission('volunteers.view_contact');
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not public.has_permission('analytics.view') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  v_scope := public.analytics_scope();
  if v_search is not null then
    v_search := '%' || replace(replace(replace(left(v_search, 80), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  return query
  with base as (
    select s.*, p.full_name as p_name, p.email::text as p_email, p.engagement_level as stored_level, vp.district_id as v_district
      from public.engagement_snapshot() s
      join public.profiles p on p.id = s.user_id
      left join public.volunteer_profiles vp on vp.user_id = s.user_id
     where (v_scope is null or vp.district_id = any (v_scope))
       and (v_search is null or p.full_name ilike v_search or (v_contact and p.email ilike v_search))
       and (p_levels is null or s.computed_level = any (p_levels))
       and (p_districts is null or vp.district_id = any (p_districts)
            or exists (select 1 from public.volunteer_districts x where x.user_id = s.user_id and x.district_id = any (p_districts)))
       and (p_languages is null or exists (select 1 from public.volunteer_languages x where x.user_id = s.user_id and x.language_code = any (p_languages)))
       and (p_categories is null or exists (select 1 from public.volunteer_categories x where x.user_id = s.user_id and x.category_id = any (p_categories)))
       and (p_tags is null or case when p_tag_mode = 'any'
              then exists (select 1 from public.user_tag_assignments t where t.user_id = s.user_id and t.tag_id = any (p_tags))
              else (select count(distinct t.tag_id) from public.user_tag_assignments t where t.user_id = s.user_id and t.tag_id = any (p_tags)) = cardinality(p_tags)
            end)
       and case coalesce(p_segment, 'all')
             when 'active'             then s.computed_level in ('active', 'engaged') and s.account_status = 'active'
             when 'inactive'           then s.computed_level in ('inactive', 'low_engagement') and s.account_status = 'active'
             when 'recent'             then s.account_status = 'active' and coalesce(s.approved_at, s.created_at) > now() - interval '30 days'
             when 'never_interested'   then s.account_status = 'active' and s.interests_total = 0
             when 'regular'            then s.assignments_completed >= 3
             when 'repeat_withdrawals' then s.withdrawals_total >= 2
             when 'accepted'           then s.allocations_accepted > 0
             when 'completed'          then s.assignments_completed > 0
             when 'archived'           then s.account_status = 'archived'
             else s.account_status <> 'archived'
           end
  )
  select b.user_id, b.p_name, case when v_contact then b.p_email end, b.v_district, b.account_status, b.computed_level,
         b.approved_at, b.last_login_at, b.last_seen_at, b.login_count, b.sessions_30d, b.last_meaningful_at, b.last_interest_at,
         b.interests_total, b.allocations_accepted, b.assignments_completed, b.withdrawals_total,
         count(*) over ()
    from base b
   order by
     case when p_sort = 'name_asc' then b.p_name end asc,
     case when p_sort = 'last_login_asc' then coalesce(greatest(b.last_seen_at, b.last_login_at), 'epoch'::timestamptz) end asc,
     case when p_sort = 'last_login_desc' then coalesce(greatest(b.last_seen_at, b.last_login_at), 'epoch'::timestamptz) end desc,
     case when p_sort = 'last_meaningful_asc' then coalesce(b.last_meaningful_at, 'epoch'::timestamptz) end asc,
     case when p_sort = 'completed_desc' then b.assignments_completed end desc,
     case when p_sort = 'interests_desc' then b.interests_total end desc,
     case when p_sort = 'withdrawals_desc' then b.withdrawals_total end desc,
     case when p_sort = 'joined_desc' then coalesce(b.approved_at, b.created_at) end desc,
     coalesce(b.last_meaningful_at, 'epoch'::timestamptz) desc,
     b.p_name asc
   limit least(greatest(coalesce(p_limit, 25), 1), 5000)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;
revoke execute on function public.volunteer_engagement_report(text, text, public.engagement_level[], smallint[], text[], smallint[], uuid[], text, text, int, int) from public, anon;
grant execute on function public.volunteer_engagement_report(text, text, public.engagement_level[], smallint[], text[], smallint[], uuid[], text, text, int, int) to authenticated;

-- ---------------------------------------------------------------------
-- Analytics overview
-- ---------------------------------------------------------------------
create or replace function public.analytics_overview(
  p_from date default null,
  p_to date default null,
  p_district smallint default null,
  p_category smallint default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_scope smallint[];
  v_from date := coalesce(p_from, public.today_ist() - 89);
  v_to date := coalesce(p_to, public.today_ist());
  v_today date := public.today_ist();
  v_from_ts timestamptz;
  v_to_ts timestamptz;
  v_result jsonb;
begin
  if not public.has_permission('analytics.view') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_to < v_from then
    raise exception 'invalid_range' using errcode = '22023';
  end if;
  if v_to - v_from > 1100 then
    v_from := v_to - 1100;
  end if;
  v_scope := public.analytics_scope();
  if p_district is not null and v_scope is not null and not (p_district = any (v_scope)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_district is not null then
    v_scope := array[p_district];
  end if;
  v_from_ts := (v_from::timestamp at time zone 'Asia/Kolkata');
  v_to_ts := ((v_to + 1)::timestamp at time zone 'Asia/Kolkata');

  with
  r as (  -- requests in scope
    select q.* from public.requests q
     where (v_scope is null or q.district_id = any (v_scope))
       and (p_category is null or q.category_id = p_category)
  ),
  dd as (  -- per active date fill
    select f.request_id, f.request_date_id, f.on_date, f.needed, f.allocated + f.external as filled, f.interested
      from public.request_date_fill f join r on r.id = f.request_id
  ),
  rs as (  -- per request summary
    select r.id, r.status, r.urgency, r.created_at, r.published_at, r.category_id, r.district_id,
           (select min(dd.on_date) from dd where dd.request_id = r.id) as first_date,
           (select max(dd.on_date) from dd where dd.request_id = r.id) as last_date,
           (select count(*) from dd where dd.request_id = r.id and dd.on_date >= v_today) as upcoming_dates,
           (select count(*) from dd where dd.request_id = r.id and dd.on_date >= v_today and dd.filled >= dd.needed) as full_dates,
           (select coalesce(sum(dd.filled), 0) from dd where dd.request_id = r.id and dd.on_date >= v_today) as upcoming_filled
      from r
  ),
  rin as (  -- requests active in the period: a date falls in it, or it was published/created in it
    select * from rs
     where (rs.first_date is not null and rs.first_date <= v_to and rs.last_date >= v_from)
        or (coalesce(rs.published_at, rs.created_at) >= v_from_ts and coalesce(rs.published_at, rs.created_at) < v_to_ts)
  ),
  vols as (
    select p.id, p.account_status, p.engagement_level, p.approved_at, p.created_at
      from public.profiles p
      left join public.volunteer_profiles vp on vp.user_id = p.id
     where exists (select 1 from public.user_roles ur join public.roles ro on ro.id = ur.role_id where ur.user_id = p.id and ro.key = 'volunteer')
       and (v_scope is null or vp.district_id = any (v_scope))
  ),
  allocs as (
    select a.*, d.on_date, d.request_id from public.request_allocations a
      join public.request_dates d on d.id = a.request_date_id
      join r on r.id = d.request_id
  )
  select jsonb_build_object(
    'range', jsonb_build_object('from', v_from, 'to', v_to),
    'scoped', v_scope is not null,
    'users', jsonb_build_object(
      'total',      (select count(*) from public.profiles p left join public.volunteer_profiles vp on vp.user_id = p.id
                      where v_scope is null or vp.district_id = any (v_scope)),
      'staff',      case when v_scope is null then (select count(distinct ur.user_id) from public.user_roles ur join public.roles ro on ro.id = ur.role_id and ro.is_staff) end,
      'volunteers', (select count(*) from vols where account_status <> 'archived'),
      'pending',    (select count(*) from vols where account_status = 'pending'),
      'active',     (select count(*) from vols where account_status = 'active' and engagement_level in ('active', 'engaged')),
      'engaged',    (select count(*) from vols where account_status = 'active' and engagement_level = 'engaged'),
      'new',        (select count(*) from vols where account_status = 'active' and engagement_level = 'new'),
      'low',        (select count(*) from vols where account_status = 'active' and engagement_level = 'low_engagement'),
      'inactive',   (select count(*) from vols where account_status = 'active' and engagement_level = 'inactive'),
      'archived',   (select count(*) from vols where account_status = 'archived'),
      'joined_in_range', (select count(*) from vols where coalesce(approved_at, created_at) >= v_from_ts and coalesce(approved_at, created_at) < v_to_ts)
    ),
    'requests', jsonb_build_object(
      'draft',         (select count(*) from rs where status = 'draft'),
      'published',     (select count(*) from rs where status = 'published'),
      'upcoming',      (select count(*) from rs where status = 'published' and upcoming_dates > 0),
      'partial',       (select count(*) from rs where status = 'published' and upcoming_dates > 0 and full_dates < upcoming_dates and upcoming_filled > 0),
      'unfilled',      (select count(*) from rs where status = 'published' and upcoming_dates > 0 and upcoming_filled = 0),
      'full',          (select count(*) from rs where status = 'published' and upcoming_dates > 0 and full_dates = upcoming_dates),
      'urgent',        (select count(*) from rs where status = 'published' and upcoming_dates > 0 and urgency = 'urgent'),
      'awaiting',      (select count(*) from rs where status = 'awaiting_completion'),
      'past',          (select count(*) from rin where last_date < v_today),
      'completed',     (select count(*) from rin where status = 'completed'),
      'not_completed', (select count(*) from rin where status = 'not_completed'),
      'cancelled',     (select count(*) from rin where status = 'cancelled'),
      'in_range',      (select count(*) from rin where status <> 'draft'),
      'new_7d',        (select count(*) from rs where status = 'published' and published_at > now() - interval '7 days'),
      'pending_interests', (select count(*) from public.request_interests i join rs on rs.id = i.request_id
                             where i.status = 'interested' and rs.status = 'published' and rs.upcoming_dates > 0)
    ),
    'volunteering', jsonb_build_object(
      'showed_interest', (select count(distinct i.volunteer_id) from public.request_interests i join r on r.id = i.request_id
                           where i.created_at >= v_from_ts and i.created_at < v_to_ts),
      'allocated',       (select count(distinct volunteer_id) from allocs where created_at >= v_from_ts and created_at < v_to_ts
                           and status in ('proposed', 'accepted', 'completed', 'no_show', 'withdrawal_requested')),
      'completed',       (select count(distinct volunteer_id) from allocs where on_date between v_from and v_to and status = 'completed'),
      'withdrew',        (select count(distinct w.volunteer_id) from public.allocation_withdrawals w
                            join public.request_allocations a on a.id = w.allocation_id
                            join public.request_dates d on d.id = a.request_date_id join r on r.id = d.request_id
                           where w.requested_at >= v_from_ts and w.requested_at < v_to_ts),
      'never',           (select count(*) from vols v where v.account_status = 'active'
                           and not exists (select 1 from public.request_interests i where i.volunteer_id = v.id))
    ),
    -- Kept apart on purpose: logging in is not the same as contributing.
    'activity', jsonb_build_object(
      'logins',        (select count(*) from public.user_login_sessions s join vols v on v.id = s.user_id
                         where s.started_at >= v_from_ts and s.started_at < v_to_ts),
      'people_logged_in', (select count(distinct s.user_id) from public.user_login_sessions s join vols v on v.id = s.user_id
                         where s.started_at >= v_from_ts and s.started_at < v_to_ts),
      'people_contributing', (select count(distinct e.user_id) from public.user_activity_events e join vols v on v.id = e.user_id
                         where e.created_at >= v_from_ts and e.created_at < v_to_ts
                           and e.event_type not in ('request_viewed', 'request_opened')),
      'meaningful_actions', (select count(*) from public.user_activity_events e join vols v on v.id = e.user_id
                         where e.created_at >= v_from_ts and e.created_at < v_to_ts
                           and e.event_type not in ('request_viewed', 'request_opened')),
      'interests',     (select count(*) from public.request_interests i join r on r.id = i.request_id
                         where i.created_at >= v_from_ts and i.created_at < v_to_ts),
      'assignments_completed', (select count(*) from allocs where status = 'completed' and on_date between v_from and v_to),
      'people_helped', (select coalesce(sum(c.people_helped), 0) from public.request_completion_records c join r on r.id = c.request_id
                         where c.outcome = 'completed' and c.confirmed_at >= v_from_ts and c.confirmed_at < v_to_ts),
      'shares',        (select count(*) from public.request_share_events e join r on r.id = e.request_id
                         where e.created_at >= v_from_ts and e.created_at < v_to_ts)
    ),
    'by_category', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name_en', c.name_en, 'name_ta', c.name_ta,
                                          'requests', x.n, 'completed', x.done) order by x.n desc)
        from (select category_id, count(*) as n, count(*) filter (where status = 'completed') as done
                from rin where status <> 'draft' group by category_id) x
        join public.assistance_categories c on c.id = x.category_id), '[]'::jsonb),
    'by_district', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'name_en', d.name_en, 'name_ta', d.name_ta,
                                          'requests', x.n, 'completed', x.done) order by x.n desc)
        from (select district_id, count(*) as n, count(*) filter (where status = 'completed') as done
                from rin where status <> 'draft' and district_id is not null group by district_id
               order by count(*) desc limit 8) x
        join public.districts d on d.id = x.district_id), '[]'::jsonb),
    'trend', coalesce((
      select jsonb_agg(jsonb_build_object('month', to_char(m.month, 'YYYY-MM'),
               'requests',  (select count(*) from rs where rs.status <> 'draft' and rs.first_date >= m.month and rs.first_date < m.month + interval '1 month'),
               'completed', (select count(*) from allocs a where a.status = 'completed' and a.on_date >= m.month and a.on_date < m.month + interval '1 month'),
               'interests', (select count(*) from public.request_interests i join r on r.id = i.request_id
                              where i.created_at >= (m.month::timestamp at time zone 'Asia/Kolkata')
                                and i.created_at < ((m.month + interval '1 month')::timestamp at time zone 'Asia/Kolkata')))
             order by m.month)
        from generate_series(date_trunc('month', v_today::timestamp) - interval '5 months', date_trunc('month', v_today::timestamp), interval '1 month') as m(month)
    ), '[]'::jsonb),
    'attention', coalesce((
      select jsonb_agg(x order by x->>'on_date', (x->>'gap')::int desc)
        from (
          select jsonb_build_object('request_id', q.id, 'title', q.title, 'slug', q.slug, 'urgency', q.urgency,
                   'on_date', dd.on_date, 'days', dd.on_date - v_today, 'needed', dd.needed, 'filled', dd.filled,
                   'gap', dd.needed - dd.filled, 'interested', dd.interested,
                   'category_en', c.name_en, 'category_ta', c.name_ta,
                   'place', coalesce(nullif(q.city, ''), dist.name_en),
                   'place_ta', case when nullif(q.city, '') is null or lower(q.city) = lower(dist.name_en) then dist.name_ta else q.city end) as x
            from dd
            join public.requests q on q.id = dd.request_id and q.status = 'published'
            join public.assistance_categories c on c.id = q.category_id
            left join public.districts dist on dist.id = q.district_id
           where dd.on_date between v_today and v_today + 7 and dd.filled < dd.needed
           order by dd.on_date, dd.needed - dd.filled desc
           limit 12
        ) t), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
revoke execute on function public.analytics_overview(date, date, smallint, smallint) from public, anon;
grant execute on function public.analytics_overview(date, date, smallint, smallint) to authenticated;

-- ---------------------------------------------------------------------
-- Suspicious-user flags (private; never touch status or eligibility)
-- ---------------------------------------------------------------------
create or replace function public.flag_user(p_user uuid, p_reason text, p_message text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.has_permission('flags.manage') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'cannot_flag_self' using errcode = '22023';
  end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 200 or char_length(coalesce(p_message, '')) > 2000 then
    raise exception 'flag_invalid' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  insert into public.suspicious_user_flags (user_id, reason, internal_message, flagged_by)
  values (p_user, v_reason, nullif(btrim(coalesce(p_message, '')), ''), auth.uid())
  returning id into v_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary)
  values (auth.uid(), 'flag.create', 'profile', p_user::text, left('Flagged: ' || v_reason, 500));
  return v_id;
end;
$$;

create or replace function public.review_flag(p_flag uuid, p_status public.flag_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_flag public.suspicious_user_flags;
begin
  if not public.has_permission('flags.manage') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_flag from public.suspicious_user_flags where id = p_flag for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_flag.user_id = auth.uid() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status in ('cleared', 'confirmed') and char_length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'flag_note_required' using errcode = '22023';
  end if;
  if char_length(coalesce(p_note, '')) > 1000 then
    raise exception 'flag_invalid' using errcode = '22023';
  end if;

  update public.suspicious_user_flags
     set status = p_status,
         resolution_note = coalesce(nullif(btrim(coalesce(p_note, '')), ''), resolution_note),
         resolved_by = case when p_status in ('cleared', 'confirmed') then auth.uid() else null end,
         resolved_at = case when p_status in ('cleared', 'confirmed') then now() else null end
   where id = p_flag;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary)
  values (auth.uid(), 'flag.' || p_status::text, 'profile', v_flag.user_id::text, left(coalesce(p_note, ''), 500));
end;
$$;

revoke execute on function public.flag_user(uuid, text, text) from public, anon;
revoke execute on function public.review_flag(uuid, public.flag_status, text) from public, anon;
grant execute on function public.flag_user(uuid, text, text) to authenticated;
grant execute on function public.review_flag(uuid, public.flag_status, text) to authenticated;

-- ---------------------------------------------------------------------
-- Volunteer dashboard: published requests that match me and I haven't offered on
-- ---------------------------------------------------------------------
create or replace function public.my_matching_requests(p_limit int default 4)
returns table (id uuid, slug text, title text, category_id smallint, district_id smallint, city text,
               urgency public.urgency_level, first_date date, open_spots int, match_place boolean, match_skill boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select vp.user_id, vp.district_id, vp.can_help_anything from public.volunteer_profiles vp
     where vp.user_id = auth.uid() and public.is_active_member(auth.uid())
  ),
  cand as (
    select q.id, q.slug, q.title, q.category_id, q.district_id, q.city, q.urgency,
           (select min(f.on_date) from public.request_date_fill f where f.request_id = q.id and f.on_date >= public.today_ist()) as first_date,
           (select coalesce(sum(greatest(f.needed - f.allocated - f.external, 0)), 0) from public.request_date_fill f
             where f.request_id = q.id and f.on_date >= public.today_ist())::int as open_spots,
           (q.district_id = me.district_id
             or exists (select 1 from public.volunteer_districts x where x.user_id = me.user_id and x.district_id = q.district_id)) as match_place,
           (me.can_help_anything
             or exists (select 1 from public.volunteer_categories x where x.user_id = me.user_id and x.category_id = q.category_id)) as match_skill
      from public.requests q, me
     where q.status = 'published'
       and not exists (select 1 from public.request_interests i where i.request_id = q.id and i.volunteer_id = me.user_id)
  )
  select * from cand
   where first_date is not null and open_spots > 0 and (match_place or match_skill)
   order by (match_place and match_skill) desc, match_place desc, (urgency = 'urgent') desc, first_date
   limit least(greatest(coalesce(p_limit, 4), 1), 12);
$$;
revoke execute on function public.my_matching_requests(int) from public, anon;
grant execute on function public.my_matching_requests(int) to authenticated;

-- Thresholds are editable by Super Admin (settings.manage) through the existing
-- "settings managed" policy; make sure the descriptions are present.
insert into public.app_settings (key, value, description) values
  ('engagement.new_days', '14', 'Volunteers are "new" for this many days after approval'),
  ('engagement.no_login_days', '30', 'Low engagement after this many days without visiting'),
  ('engagement.no_activity_days', '60', 'Inactive after this many days without meaningful activity (and no visit)'),
  ('engagement.no_interest_days', '90', 'Low engagement after this many days without offering to help')
on conflict (key) do nothing;

-- Brief: "Admins and Super Admins should be able to flag an account as suspicious."
insert into public.role_permissions (role_id, permission_key)
select r.id, p.key from public.roles r, (values ('flags.view'), ('flags.manage')) as p(key)
 where r.key = 'admin'
on conflict do nothing;

-- Every CSV export of personal data is recorded (who, what, how many rows, which filters).
create or replace function public.log_export(p_kind text, p_rows int, p_filters jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('reports.export') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_kind !~ '^[a-z_]{3,40}$' or pg_column_size(p_filters) > 4000 then
    raise exception 'invalid' using errcode = '22023';
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary, after_data)
  values (auth.uid(), 'export.' || p_kind, 'report', null, format('Exported %s rows', greatest(p_rows, 0)), p_filters);
end;
$$;
revoke execute on function public.log_export(text, int, jsonb) from public, anon;
grant execute on function public.log_export(text, int, jsonb) to authenticated;
