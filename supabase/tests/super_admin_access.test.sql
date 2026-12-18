-- pgTAP: Super Admin is never limited by volunteer verification
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'sa@test.local', '{"full_name":"Pgt Super"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a2', 'unverified@test.local', '{"full_name":"Pgt Unverified"}', 'authenticated', 'authenticated');
update public.profiles set account_status = 'active' where email in ('sa@test.local', 'unverified@test.local');
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000a1', id from public.roles where key = 'super_admin';
insert into public.user_roles (user_id, role_id) select u, r.id from public.roles r, unnest(array['00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a2']::uuid[]) u where r.key = 'volunteer';
insert into public.volunteer_profiles (user_id, district_id, available_any_day, can_help_anything, verification_status)
select u, (select id from public.districts where name_en = 'Madurai'), true, true, 'unverified'
from unnest(array['00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a2']::uuid[]) u;

-- A "verified volunteers only" request
insert into public.requests (id, category_id, title, status, district_id, volunteers_needed, published_at, trusted_only)
select '80000000-0000-0000-0000-000000000001', c.id, 'Pgt trusted-only request', 'published', d.id, 2, now(), true
from public.assistance_categories c, public.districts d where c.key = 'reader' and d.name_en = 'Madurai';
insert into public.request_dates (id, request_id, on_date) values ('81000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000001', current_date + 5);

select ok(public.is_trusted_volunteer('00000000-0000-0000-0000-0000000000a1'), 'a Super Admin counts as trusted without document verification');

set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000a2"}';
select throws_ok($$select public.express_interest('80000000-0000-0000-0000-000000000001', array['81000000-0000-0000-0000-000000000001']::uuid[])$$,
  '22023', 'verified_only', 'an unverified volunteer still cannot offer on a verified-only request');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000a1"}';
select lives_ok($$select public.express_interest('80000000-0000-0000-0000-000000000001', array['81000000-0000-0000-0000-000000000001']::uuid[])$$,
  'a Super Admin can offer on a verified-only request');
select lives_ok($$select public.allocate_volunteer('81000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1')$$,
  'a Super Admin can be allocated to a verified-only request');

select * from finish();
rollback;
