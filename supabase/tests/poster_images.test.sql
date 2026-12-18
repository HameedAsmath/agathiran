-- pgTAP: poster picture library — staff can see, only a Super Admin can change
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000b1', 'pi-sa@test.local', '{"full_name":"Pgt Pic Super"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'pi-coord@test.local', '{"full_name":"Pgt Pic Coord"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b3', 'pi-vol@test.local', '{"full_name":"Pgt Pic Volunteer"}', 'authenticated', 'authenticated');
update public.profiles set account_status = 'active' where email like 'pi-%@test.local';
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000b1', id from public.roles where key = 'super_admin';
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000b2', id from public.roles where key = 'request_manager';
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000b3', id from public.roles where key = 'volunteer';

insert into public.poster_images (id, storage_path, label)
values ('90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000001.jpg', 'Pgt picture');

select is((select layout from public.poster_templates where is_default), 'appeal', 'the default poster template uses the Appeal layout');

-- Super Admin
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b1"}';
select lives_ok($$insert into public.poster_images (storage_path, label, uploaded_by)
  values ('90000000-0000-0000-0000-000000000002.png', 'Pgt 2', '00000000-0000-0000-0000-0000000000b1')$$, 'a Super Admin can add a picture');
select lives_ok($$update public.poster_images set is_default = true where id = '90000000-0000-0000-0000-000000000001'$$, 'a Super Admin can set the default picture');
select throws_ok($$insert into public.poster_images (storage_path) values ('not-a-safe-name.gif')$$, '23514', null, 'only uuid-named jpg/png/webp files are accepted');

-- Coordinator (staff, not Super Admin)
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b2"}';
select ok((select count(*) from public.poster_images where storage_path like '90000000-%') = 2, 'staff can see the picture library');
select throws_ok($$insert into public.poster_images (storage_path) values ('90000000-0000-0000-0000-000000000003.jpg')$$, '42501', null, 'staff who are not Super Admin cannot add pictures');
update public.poster_images set is_default = false where id = '90000000-0000-0000-0000-000000000001';
reset role;
select ok((select is_default from public.poster_images where id = '90000000-0000-0000-0000-000000000001'), 'staff who are not Super Admin cannot change defaults');

-- Volunteer
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b3"}';
select is((select count(*) from public.poster_images)::int, 0, 'volunteers cannot see the picture library');

reset role;
select * from finish();
rollback;
