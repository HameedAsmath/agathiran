-- pgTAP security tests for RBAC + RLS. Run with: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- ---------------------------------------------------------------------
-- Fixtures: four users created through auth.users (exercises the signup trigger)
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'super@test.local', '{"full_name":"Super Admin"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'verifier@test.local', '{"full_name":"Verifier"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'vol@test.local', '{"full_name":"Volunteer One","privacy_accepted":"true"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 'new@test.local', '{"full_name":"New Person"}', 'authenticated', 'authenticated');

select is(
  (select account_status::text from public.profiles where id = '00000000-0000-0000-0000-00000000000d'),
  'pending', 'signup creates a pending profile');
select is(
  (select count(*)::int from public.user_roles where user_id = '00000000-0000-0000-0000-00000000000d'),
  0, 'signup grants no role');
select isnt(
  (select privacy_accepted_at from public.profiles where id = '00000000-0000-0000-0000-00000000000c'),
  null, 'privacy acceptance is recorded at signup');

-- Bootstrap as postgres (no JWT) — mirrors the documented Super Admin bootstrap.
update public.profiles set account_status = 'active'
 where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c');
insert into public.user_roles (user_id, role_id)
select '00000000-0000-0000-0000-00000000000a', id from public.roles where key = 'super_admin';
insert into public.user_roles (user_id, role_id)
select '00000000-0000-0000-0000-00000000000b', id from public.roles where key = 'verification_manager';
insert into public.user_roles (user_id, role_id)
select '00000000-0000-0000-0000-00000000000c', id from public.roles where key = 'volunteer';

-- A published and a draft request (created as postgres).
insert into public.requests (id, category_id, title, status, district_id)
select '10000000-0000-0000-0000-000000000001', c.id, 'Published scribe request', 'published', d.id
from public.assistance_categories c, public.districts d where c.key = 'exam_scribe' and d.name_en = 'Madurai';
insert into public.requests (id, category_id, title, status)
select '10000000-0000-0000-0000-000000000002', id, 'Secret draft request', 'draft'
from public.assistance_categories where key = 'reader';
insert into public.request_private_details (request_id, beneficiary_name, contact_phone)
values ('10000000-0000-0000-0000-000000000001', 'Private Student', '9876543210');
insert into public.suspicious_user_flags (user_id, reason, flagged_by)
values ('00000000-0000-0000-0000-00000000000c', 'Test flag reason', '00000000-0000-0000-0000-00000000000a');

select set_config('test.super_role', (select id::text from public.roles where key = 'super_admin'), true);

-- ---------------------------------------------------------------------
-- Anonymous visitor
-- ---------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is((select count(*)::int from public.requests where id in ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002')), 1, 'anon sees only published requests');
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles at all');
select throws_ok('select * from public.request_private_details', '42501', null, 'anon cannot read private details');
select lives_ok('select * from public.public_impact_stats()', 'anon can read aggregate impact stats');

-- ---------------------------------------------------------------------
-- Volunteer (c)
-- ---------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-00000000000c"}';

select is((select count(*)::int from public.profiles), 1, 'volunteer sees only own profile');
select is((select count(*)::int from public.request_private_details), 0, 'volunteer cannot see beneficiary private details');
select is((select count(*)::int from public.suspicious_user_flags), 0, 'volunteer cannot see flags (including about themselves)');
select is((select count(*)::int from public.requests where status = 'draft'), 0, 'volunteer cannot see drafts');

select throws_ok(
  $$update public.profiles set account_status = 'active' where id = '00000000-0000-0000-0000-00000000000c'$$,
  '42501', null, 'volunteer cannot change own account status (column privilege)');
select throws_ok(
  $$insert into public.user_roles (user_id, role_id) values ('00000000-0000-0000-0000-00000000000c', current_setting('test.super_role')::uuid)$$,
  '42501', null, 'volunteer cannot grant themselves super admin');
select throws_ok(
  $$select public.approve_volunteer('00000000-0000-0000-0000-00000000000d')$$,
  '42501', null, 'volunteer cannot approve others');
select throws_ok(
  $$insert into public.requests (category_id, title, created_by) values (1, 'Sneaky request', '00000000-0000-0000-0000-00000000000c')$$,
  '42501', null, 'volunteer cannot create requests');
select lives_ok(
  $$update public.profiles set full_name = 'Volunteer Renamed' where id = '00000000-0000-0000-0000-00000000000c'$$,
  'volunteer can edit own name');

-- ---------------------------------------------------------------------
-- Verification manager (b)
-- ---------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-00000000000b"}';

select lives_ok($$select public.approve_volunteer('00000000-0000-0000-0000-00000000000d')$$,
  'verification manager can approve a pending volunteer');
select throws_ok(
  $$select public.assign_role('00000000-0000-0000-0000-00000000000d', 'admin')$$,
  '42501', null, 'verification manager cannot grant staff roles');
select throws_ok(
  $$select public.assign_role('00000000-0000-0000-0000-00000000000b', 'super_admin')$$,
  '42501', null, 'nobody can change their own roles');

-- ---------------------------------------------------------------------
-- Super admin (a)
-- ---------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-00000000000a"}';

select lives_ok($$select public.assign_role('00000000-0000-0000-0000-00000000000d', 'request_manager')$$,
  'super admin can assign a custom staff role');
select throws_ok(
  $$delete from public.user_roles where user_id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'super admin cannot remove their own role (prevents lock-out)');

reset role;
select is(
  (select account_status::text from public.profiles where id = '00000000-0000-0000-0000-00000000000d'),
  'active', 'approved user is active');

select * from finish();
rollback;
