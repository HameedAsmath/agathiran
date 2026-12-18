-- pgTAP: new volunteer offers notify the right coordinators and drive the badges
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000c1', 'oa-coord@test.local', '{"full_name":"Pgt Madurai Coord"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c2', 'oa-other@test.local', '{"full_name":"Pgt Other Coord"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c3', 'oa-vol@test.local', '{"full_name":"Pgt Offer Volunteer"}', 'authenticated', 'authenticated');
update public.profiles set account_status = 'active' where email like 'oa-%@test.local';
-- c1: coordinator for Madurai; c2: coordinator for another district only
insert into public.user_roles (user_id, role_id, scope_district_id)
select '00000000-0000-0000-0000-0000000000c1', id, (select id from public.districts where name_en = 'Madurai') from public.roles where key = 'regional_coordinator';
insert into public.user_roles (user_id, role_id, scope_district_id)
select '00000000-0000-0000-0000-0000000000c2', id, (select id from public.districts where name_en <> 'Madurai' order by id limit 1) from public.roles where key = 'regional_coordinator';
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000c3', id from public.roles where key = 'volunteer';
insert into public.volunteer_profiles (user_id, district_id, available_any_day, can_help_anything)
values ('00000000-0000-0000-0000-0000000000c3', (select id from public.districts where name_en = 'Madurai'), true, true);

insert into public.requests (id, category_id, title, status, district_id, volunteers_needed, published_at)
select 'a0000000-0000-0000-0000-000000000001', c.id, 'Pgt offer request', 'published', d.id, 2, now()
from public.assistance_categories c, public.districts d where c.key = 'reader' and d.name_en = 'Madurai';
insert into public.request_dates (id, request_id, on_date) values ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_date + 5);

-- The volunteer offers to help
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000c3"}';
select lives_ok($$select public.express_interest('a0000000-0000-0000-0000-000000000001', array['a1000000-0000-0000-0000-000000000001']::uuid[])$$,
  'a volunteer can still offer to help');
reset role;

select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c1' and type = 'new_offer'), 1,
  'the coordinator for that district gets a "new offer" notification');
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c2' and type = 'new_offer'), 0,
  'a coordinator for another district is not notified');
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c3' and type = 'new_offer'), 0,
  'the volunteer is not told about their own offer as a coordinator');
select is((select link_path from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c1' and type = 'new_offer'),
  '/admin/requests/a0000000-0000-0000-0000-000000000001/allocate', 'the notification opens the request''s Volunteers page');

-- Badge counts, as the coordinators
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000c1"}';
select is((select offers from public.new_offer_counts() where request_id = 'a0000000-0000-0000-0000-000000000001'), 1,
  'the coordinator sees 1 new offer on the request');
select is(public.mark_offers_seen('a0000000-0000-0000-0000-000000000001'), 1, 'opening the Volunteers page marks the offer as seen');
select is((select count(*)::int from public.new_offer_counts() where request_id = 'a0000000-0000-0000-0000-000000000001'), 0,
  'after that, the badge is gone');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000c2"}';
select is(public.mark_offers_seen('a0000000-0000-0000-0000-000000000001'), 0, 'a coordinator for another district cannot clear it');
reset role;

select * from finish();
rollback;
