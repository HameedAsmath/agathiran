-- pgTAP: public feedback — everyone reads what is visible, only permitted staff write
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000f1', 'fb-admin@test.local', '{"full_name":"Pgt Fb Admin"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f2', 'fb-coord@test.local', '{"full_name":"Pgt Fb Coord"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f3', 'fb-vol@test.local', '{"full_name":"Pgt Fb Volunteer"}', 'authenticated', 'authenticated');
update public.profiles set account_status = 'active' where email like 'fb-%@test.local';
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000f1', id from public.roles where key = 'admin';
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000f2', id from public.roles where key = 'volunteer_coordinator';
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000f3', id from public.roles where key = 'volunteer';

-- Admin
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000f1"}';
select lives_ok($$insert into public.feedback (quote_en, display_name, consent_given) values ('Pgt visible words here', 'Pgt One', true)$$, 'an admin can post feedback');
select lives_ok($$insert into public.feedback (quote_ta, display_name, is_visible, consent_given) values ('மறைக்கப்பட்ட கருத்து', 'Pgt Two', false, true)$$, 'Tamil only, hidden');
select throws_ok($$insert into public.feedback (quote_en, consent_given) values ('Pgt without permission', false)$$, '23514', null, 'nothing is saved without the person''s permission');
select throws_ok($$insert into public.feedback (display_name, consent_given) values ('Pgt no words', true)$$, '23514', null, 'feedback needs words in one language');
select is((select count(*) from public.feedback where display_name like 'Pgt%')::int, 2, 'an admin sees hidden feedback too');
select throws_ok($$select created_by from public.feedback$$, '42501', null, 'who typed it in is not readable');

-- Visitor who is not logged in
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select string_agg(display_name, ',') from public.feedback where display_name like 'Pgt%'), 'Pgt One', 'visitors see only visible feedback');
select throws_ok($$select created_by from public.feedback$$, '42501', null, 'visitors cannot see who typed it in');
select throws_ok($$insert into public.feedback (quote_en, consent_given) values ('Pgt from a stranger', true)$$, '42501', null, 'visitors cannot post');
select throws_ok($$delete from public.feedback$$, '42501', null, 'visitors cannot delete');

-- Volunteer, and staff without the permission
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000f3"}';
select is((select count(*) from public.feedback where display_name like 'Pgt%')::int, 1, 'volunteers see only visible feedback');
select throws_ok($$insert into public.feedback (quote_en, consent_given) values ('Pgt from a volunteer', true)$$, '42501', null, 'volunteers cannot post');
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000f2"}';
select throws_ok($$insert into public.feedback (quote_en, consent_given) values ('Pgt from a coordinator', true)$$, '42501', null, 'staff without the permission cannot post');
delete from public.feedback where display_name = 'Pgt One';
reset role;
select is((select count(*) from public.feedback where display_name = 'Pgt One')::int, 1, 'staff without the permission cannot delete');
select is((select created_by from public.feedback where display_name = 'Pgt One'), '00000000-0000-0000-0000-0000000000f1'::uuid, 'the author is recorded');

-- Deleting leaves no copy of the words
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000f1"}';
delete from public.feedback where display_name = 'Pgt One';
reset role;
select ok(exists (select 1 from public.audit_logs where action = 'delete_feedback' and actor_id = '00000000-0000-0000-0000-0000000000f1'), 'deleting is recorded');
select is((select count(*) from public.audit_logs a where entity_type = 'feedback' and a::text like '%Pgt visible%')::int, 0, 'the log does not keep the words');

select * from finish();
rollback;
