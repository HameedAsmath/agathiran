-- pgTAP: Phase 2 user-management functions
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'sa2@test.local', '{"full_name":"Super"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a2', 'viewer@test.local', '{"full_name":"Viewer"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 'vol2@test.local', '{"full_name":"Kavya"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a4', 'vol3@test.local', '{"full_name":"Arun"}', 'authenticated', 'authenticated');

update public.profiles set account_status = 'active' where id in (
  '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2',
  '00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a4');
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000a1', id from public.roles where key = 'super_admin';
-- "viewer" can see users but NOT contact details
insert into public.roles (key, name, is_staff) values ('test_viewer', 'Test viewer', true);
insert into public.role_permissions (role_id, permission_key) select id, 'users.view' from public.roles where key = 'test_viewer';
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000a2', id from public.roles where key = 'test_viewer';

insert into public.tags (id, name) values
  ('20000000-0000-0000-0000-000000000001', 'pgtap-reliable'), ('20000000-0000-0000-0000-000000000002', 'pgtap-scribe');
insert into public.user_tag_assignments (user_id, tag_id) values
  ('00000000-0000-0000-0000-0000000000a3', '20000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-0000000000a3', '20000000-0000-0000-0000-000000000002'),
  ('00000000-0000-0000-0000-0000000000a4', '20000000-0000-0000-0000-000000000001');

-- ---------------- volunteer saves own profile ----------------
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000a3"}';

select lives_ok($$
  select public.save_my_volunteer_profile(jsonb_build_object(
    'full_name', 'Pgtapfixture Kavya', 'phone', '9876500001', 'area', 'Anna Nagar',
    'district_id', (select id from public.districts where name_en = 'Madurai'),
    'category_ids', jsonb_build_array((select id from public.assistance_categories where key = 'exam_scribe')),
    'language_codes', jsonb_build_array('ta', 'en'), 'available_weekdays', jsonb_build_array(0, 6)), true)
$$, 'volunteer can save own profile');
select is((select count(*)::int from public.volunteer_languages), 2, 'languages saved');
select isnt((select onboarding_done_at from public.profiles where id = '00000000-0000-0000-0000-0000000000a3'), null, 'onboarding marked complete');
select throws_ok($$select * from public.search_users()$$, '42501', null, 'volunteer cannot search users');
select throws_ok($$select * from public.admin_user_stats()$$, '42501', null, 'volunteer cannot read admin stats');
select throws_ok($$update public.volunteer_profiles set verification_status = 'verified' where user_id = '00000000-0000-0000-0000-0000000000a3'$$,
  '42501', null, 'volunteer cannot mark themselves verified');

-- ---------------- viewer (users.view only) ----------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000a2"}';

select is((select phone from public.search_users(p_query => 'Pgtapfixture')), null, 'phone hidden without volunteers.view_contact');
select is((select count(*)::int from public.search_users(p_tag_ids => array['20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002']::uuid[], p_tag_mode => 'all')),
  1, 'tag AND filter');
select is((select count(*)::int from public.search_users(p_tag_ids => array['20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002']::uuid[], p_tag_mode => 'any')),
  2, 'tag OR filter');
select is((select count(*)::int from public.search_users(p_query => 'Pgtapfixture', p_languages => array['ta'], p_district_ids => array[(select id from public.districts where name_en = 'Madurai')])),
  1, 'language + district filter');
select is((select count(*)::int from public.search_users(p_query => '100%_')), 0, 'LIKE wildcards in search are escaped');
select throws_ok($$select public.set_role_permissions((select id from public.roles where key = 'admin'), array['audit.view'])$$,
  '42501', null, 'non-super-admin cannot edit role permissions');

-- ---------------- super admin ----------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000a1"}';
select is((select phone from public.search_users(p_query => 'Pgtapfixture')), '9876500001', 'super admin sees phone');
select throws_ok($$select public.set_role_permissions((select id from public.roles where key = 'super_admin'), array['audit.view'])$$,
  '42501', null, 'super_admin role permissions are fixed');

select * from finish();
rollback;
