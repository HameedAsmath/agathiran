-- pgTAP: Phase 6 engagement classification, analytics scoping, flags, matching
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000e0', 'e-admin@test.local',  '{"full_name":"Pgt Admin"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e9', 'e-scoped@test.local', '{"full_name":"Pgt Chennai Admin"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e1', 'e-old@test.local',    '{"full_name":"Pgt Old Quiet"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', 'e-new@test.local',    '{"full_name":"Pgt Brand New"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e3', 'e-helper@test.local', '{"full_name":"Pgt Helper"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e4', 'e-low@test.local',    '{"full_name":"Pgt Visits Only"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e5', 'e-arch@test.local',   '{"full_name":"Pgt Archived"}', 'authenticated', 'authenticated');

update public.profiles set account_status = 'active', approved_at = now() - interval '200 days', created_at = now() - interval '200 days'
 where email like 'e-%@test.local';
update public.profiles set approved_at = now() - interval '3 days' where email = 'e-new@test.local';
update public.profiles set last_seen_at = now() - interval '2 days', last_login_at = now() - interval '2 days' where email = 'e-low@test.local';
update public.profiles set account_status = 'archived' where email = 'e-arch@test.local';

insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000e0', id from public.roles where key = 'admin';
insert into public.user_roles (user_id, role_id, scope_district_id)
select '00000000-0000-0000-0000-0000000000e9', r.id, d.id from public.roles r, public.districts d where r.key = 'admin' and d.name_en = 'Chennai';
insert into public.user_roles (user_id, role_id)
select u, r.id from public.roles r, unnest(array['00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e2',
  '00000000-0000-0000-0000-0000000000e3','00000000-0000-0000-0000-0000000000e4','00000000-0000-0000-0000-0000000000e5']::uuid[]) u
 where r.key = 'volunteer';
insert into public.volunteer_profiles (user_id, district_id, available_any_day, can_help_anything)
select u, (select id from public.districts where name_en = 'Madurai'), true, true
from unnest(array['00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e2',
  '00000000-0000-0000-0000-0000000000e3','00000000-0000-0000-0000-0000000000e4','00000000-0000-0000-0000-0000000000e5']::uuid[]) u;

-- A published Madurai request; the helper accepted an allocation on it.
insert into public.requests (id, category_id, title, status, district_id, volunteers_needed, published_at)
select '60000000-0000-0000-0000-000000000001', c.id, 'Pgt analytics request', 'published', d.id, 2, now()
from public.assistance_categories c, public.districts d where c.key = 'reader' and d.name_en = 'Madurai';
insert into public.request_dates (id, request_id, on_date) values
  ('61000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', current_date + 2);
insert into public.request_allocations (id, request_id, request_date_id, volunteer_id, status)
values ('62000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '61000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e3', 'proposed');
update public.request_allocations set status = 'accepted' where id = '62000000-0000-0000-0000-000000000001';

select ok((select count(*) = 1 from public.user_activity_events where user_id = '00000000-0000-0000-0000-0000000000e3' and event_type = 'allocation_accepted'),
  'accepting an allocation is recorded as engagement');

-- ---------------- classification ----------------
select lives_ok($$select public.refresh_engagement_levels()$$, 'scheduled refresh runs');
select is((select engagement_level::text from public.profiles where email = 'e-old@test.local'), 'inactive', 'no visits and no activity → inactive');
select is((select engagement_level::text from public.profiles where email = 'e-new@test.local'), 'new', 'recently approved → new');
select is((select engagement_level::text from public.profiles where email = 'e-helper@test.local'), 'engaged', 'recently accepted help → engaged');
select is((select engagement_level::text from public.profiles where email = 'e-low@test.local'), 'low_engagement', 'visits but never offers → low engagement (login is not contribution)');
select is((select engagement_level::text from public.profiles where email = 'e-arch@test.local'), 'archived', 'archived stays archived');

update public.app_settings set value = '400' where key = 'engagement.no_activity_days';
select public.refresh_engagement_levels();
select isnt((select engagement_level::text from public.profiles where email = 'e-old@test.local'), 'inactive', 'thresholds are configurable');
update public.app_settings set value = '60' where key = 'engagement.no_activity_days';

-- ---------------- permissions ----------------
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000e2"}';
select throws_ok($$select public.refresh_engagement_levels()$$, '42501', null, 'volunteers cannot recalculate');
select throws_ok($$select * from public.volunteer_engagement_report()$$, '42501', null, 'volunteers cannot see the engagement report');
select throws_ok($$select public.analytics_overview()$$, '42501', null, 'volunteers cannot see analytics');
select throws_ok($$select public.flag_user('00000000-0000-0000-0000-0000000000e1', 'Looks fake')$$, '42501', null, 'volunteers cannot flag');
select is((select count(*)::int from public.my_matching_requests() where id = '60000000-0000-0000-0000-000000000001'), 1, 'matching request shown on the volunteer dashboard');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000e0"}';
select is((select count(*)::int from public.volunteer_engagement_report(p_search => 'Pgt')), 4, 'admin sees all non-archived volunteers');
select is((select count(*)::int from public.volunteer_engagement_report(p_search => 'Pgt', p_segment => 'never_interested')), 4, 'segment: never offered to help');
select is((select count(*)::int from public.volunteer_engagement_report(p_search => 'Pgt', p_segment => 'accepted')), 1, 'segment: accepted an allocation');
select ok((public.analytics_overview()->'attention'->0->>'gap')::int >= 1, 'needs-attention list shows unfilled upcoming dates');

select set_config('test.flag', public.flag_user('00000000-0000-0000-0000-0000000000e4', 'Duplicate account?', 'Same phone as another user')::text, true);
select is((select account_status::text from public.profiles where email = 'e-low@test.local'), 'active', 'flagging never changes account status');
select throws_ok($$select public.review_flag(current_setting('test.flag')::uuid, 'cleared', '')$$, '22023', 'flag_note_required', 'clearing a flag needs a note');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000e4"}';
select is((select count(*)::int from public.suspicious_user_flags), 0, 'flagged person cannot see the flag');

-- ---------------- district scope ----------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000e9"}';
select is((select count(*)::int from public.volunteer_engagement_report(p_search => 'Pgt')), 0, 'Chennai-scoped admin does not see Madurai volunteers');
select throws_ok($$select public.analytics_overview(p_district => (select id from public.districts where name_en = 'Madurai'))$$, '42501', null, 'scoped admin cannot open another district');

select * from finish();
rollback;
