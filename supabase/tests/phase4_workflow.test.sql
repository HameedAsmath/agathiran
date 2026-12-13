-- pgTAP: Phase 4 interest / allocation / withdrawal / completion
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000c1', 'coord@test.local', '{"full_name":"Coord"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c2', 'v1@test.local', '{"full_name":"Pgt Vol One"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c3', 'v2@test.local', '{"full_name":"Pgt Vol Two"}', 'authenticated', 'authenticated');
update public.profiles set account_status = 'active' where email in ('coord@test.local', 'v1@test.local', 'v2@test.local');
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000c1', id from public.roles where key = 'volunteer_coordinator';
insert into public.user_roles (user_id, role_id) select u, r.id from public.roles r, unnest(array['00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-0000000000c3']::uuid[]) u where r.key = 'volunteer';
insert into public.volunteer_profiles (user_id, district_id, available_any_day, can_help_anything)
select u, (select id from public.districts where name_en = 'Madurai'), true, true
from unnest(array['00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-0000000000c3']::uuid[]) u;

-- A published request with two dates, one volunteer needed per date.
insert into public.requests (id, category_id, title, status, district_id, volunteers_needed, default_start_time, published_at)
select '30000000-0000-0000-0000-000000000001', c.id, 'Pgt workflow request', 'published', d.id, 1, '10:00', now()
from public.assistance_categories c, public.districts d where c.key = 'reader' and d.name_en = 'Madurai';
insert into public.request_private_details (request_id, contact_name, contact_phone, share_contact_with_allocated)
values ('30000000-0000-0000-0000-000000000001', 'Parent', '9876500077', true);
insert into public.request_dates (id, request_id, on_date) values
  ('31000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', current_date + 10),
  ('31000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', current_date + 11);

-- ---------------- volunteers show interest ----------------
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000c2"}';
select lives_ok($$select public.express_interest('30000000-0000-0000-0000-000000000001', array['31000000-0000-0000-0000-000000000001']::uuid[], 'Happy to help')$$, 'volunteer 1 offers for day 1');
select lives_ok($$select public.express_interest('30000000-0000-0000-0000-000000000001', array['31000000-0000-0000-0000-000000000001']::uuid[])$$, 'offering twice is safe');
select is((select count(*)::int from public.request_interests where request_id = '30000000-0000-0000-0000-000000000001'), 1, 'no duplicate interest');
select throws_ok($$select public.allocate_volunteer('31000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c2')$$, '42501', null, 'volunteers cannot allocate');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000c3"}';
select lives_ok($$select public.express_interest('30000000-0000-0000-0000-000000000001', array['31000000-0000-0000-0000-000000000001']::uuid[])$$, 'volunteer 2 offers for day 1');
select throws_ok($$select public.express_interest('30000000-0000-0000-0000-000000000001', array[gen_random_uuid()])$$, '22023', null, 'dates from another request are rejected');

-- ---------------- coordinator allocates ----------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000c1"}';
select set_config('test.alloc', public.allocate_volunteer('31000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c2')::text, true);
select is((select status::text from public.request_allocations where id = current_setting('test.alloc')::uuid), 'proposed', 'allocation proposed');
select throws_ok($$select public.allocate_volunteer('31000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c3')$$, '22023', 'date_full', 'over-allocation is blocked');
select throws_ok($$select public.allocate_volunteer('31000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c2', true)$$, '22023', 'already_allocated', 'same volunteer cannot be allocated twice for one date');
select lives_ok($$select public.allocate_volunteer('31000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c3', true)$$, 'a backup can be added when full');
select is((select status::text from public.request_interests where volunteer_id = '00000000-0000-0000-0000-0000000000c3'), 'allocated', 'backup volunteer is marked allocated');

-- ---------------- volunteer accepts; contact sharing ----------------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000c2"}';
select ok((select count(*) = 1 from public.notifications where user_id = '00000000-0000-0000-0000-0000000000c2' and type = 'allocation'), 'allocated volunteer is notified (and only they can see it)');
select is((select count(*)::int from public.my_assignment_contact(current_setting('test.alloc')::uuid)), 0, 'no contact before accepting');
select lives_ok($$select public.respond_allocation(current_setting('test.alloc')::uuid, true)$$, 'volunteer accepts');
select is((select contact_phone from public.my_assignment_contact(current_setting('test.alloc')::uuid)), '9876500077', 'contact shared after accepting');
select lives_ok($$select public.request_withdrawal(current_setting('test.alloc')::uuid, 'Fever')$$, 'volunteer requests withdrawal');

reset role;
select ok((select count(*) = 1 from public.admin_alerts where dedupe_key = 'withdraw:' || current_setting('test.alloc') and resolved_at is null), 'withdrawal raises an alert');

set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000c1"}';
select lives_ok($$select public.decide_withdrawal((select id from public.allocation_withdrawals where allocation_id = current_setting('test.alloc')::uuid), true)$$, 'coordinator approves withdrawal');

-- ---------------- lifecycle & completion ----------------
reset role;
update public.request_dates set on_date = current_date - 3 where request_id = '30000000-0000-0000-0000-000000000001';
select public.run_lifecycle();
select is((select status::text from public.requests where id = '30000000-0000-0000-0000-000000000001'), 'awaiting_completion', 'past requests move to completion check');

set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000c1"}';
select throws_ok($$select public.confirm_completion('30000000-0000-0000-0000-000000000001', false, '')$$, '22023', 'reason_required', 'not-completed needs a reason');

select * from finish();
rollback;
