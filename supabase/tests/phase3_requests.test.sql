-- pgTAP: Phase 3 request authoring / publishing / discovery
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000b1', 'rm@test.local', '{"full_name":"Req Manager"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'regional@test.local', '{"full_name":"Regional"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b3', 'vol9@test.local', '{"full_name":"Vol"}', 'authenticated', 'authenticated');
update public.profiles set account_status = 'active' where email in ('rm@test.local', 'regional@test.local', 'vol9@test.local');
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000b1', id from public.roles where key = 'request_manager';
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000b3', id from public.roles where key = 'volunteer';
insert into public.user_roles (user_id, role_id, scope_district_id)
select '00000000-0000-0000-0000-0000000000b2', r.id, d.id from public.roles r, public.districts d
where r.key = 'regional_coordinator' and d.name_en = 'Madurai';

select set_config('test.madurai', (select id::text from public.districts where name_en = 'Madurai'), true);
select set_config('test.theni', (select id::text from public.districts where name_en = 'Theni'), true);
select set_config('test.scribe', (select id::text from public.assistance_categories where key = 'exam_scribe'), true);

-- ---------------- request manager ----------------
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b1"}';

select lives_ok($$
  select set_config('test.req', public.save_request(jsonb_build_object(
    'category_id', current_setting('test.scribe'), 'title', 'Pgtap SSLC scribe series',
    'district_id', current_setting('test.madurai'), 'place_name', 'Govt Girls School', 'city', 'Madurai',
    'default_start_time', '10:00',
    'private', jsonb_build_object('contact_name', 'Parent', 'contact_phone', '9876500099'),
    'dates', jsonb_build_array(
       jsonb_build_object('on_date', (current_date + 10)::text, 'subject', 'Tamil'),
       jsonb_build_object('on_date', (current_date + 11)::text, 'subject', 'English', 'volunteers_needed', '2'))))::text, true)
$$, 'request manager saves a multi-date request');

select is((select status::text from public.requests where id = current_setting('test.req')::uuid), 'draft', 'new requests are drafts');
select is((select count(*)::int from public.request_dates where request_id = current_setting('test.req')::uuid), 2, 'two dates saved');
select is((select contact_phone from public.request_private_details where request_id = current_setting('test.req')::uuid), '9876500099', 'private details saved');
select is((select set_request_status(current_setting('test.req')::uuid, 'publish') ->> 'ok'), 'true', 'publish succeeds when complete');
select is((select public.request_open_spots(current_setting('test.req')::uuid)), 3, 'open spots = 1 + 2');
select ok((select count(*) > 0 from public.find_similar_requests('Pgtap SSLC scribe', current_setting('test.scribe')::smallint, current_date + 10)), 'similar request detected');

-- incomplete draft cannot be published
select set_config('test.req2', public.save_request(jsonb_build_object('category_id', current_setting('test.scribe'), 'title', 'Pgtap incomplete', 'district_id', current_setting('test.madurai')))::text, true);
select is((select set_request_status(current_setting('test.req2')::uuid, 'publish') -> 'problems'), '["dates", "place"]'::jsonb, 'publish lists missing fields');

-- ---------------- anonymous ----------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select ok((select count(*) >= 1 from public.search_public_requests(p_query => 'Pgtap SSLC')), 'anon finds the published request');
select is((select count(*)::int from public.search_public_requests(p_query => 'Pgtap incomplete')), 0, 'anon never sees drafts');
select is((select open from (select public.request_open_spots(current_setting('test.req2')::uuid) as open) x), 0, 'no spots exposed for drafts');

-- ---------------- volunteer ----------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b3"}';
select throws_ok($$select public.save_request(jsonb_build_object('category_id', current_setting('test.scribe'), 'title', 'Volunteer sneaky'))$$,
  '42501', null, 'volunteer cannot create requests');
select throws_ok($$select public.set_request_status(current_setting('test.req')::uuid, 'unpublish')$$, '42501', null, 'volunteer cannot unpublish');
select throws_ok($$select public.consume_ai_quota('text')$$, '42501', null, 'volunteer cannot use AI quota');

-- ---------------- regional coordinator (Madurai only) ----------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000b2"}';
select throws_ok($$select public.save_request(jsonb_build_object('category_id', current_setting('test.scribe'), 'title', 'Other district', 'district_id', current_setting('test.theni')))$$,
  '42501', null, 'regional coordinator cannot create outside their district');

select * from finish();
rollback;
