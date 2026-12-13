-- pgTAP: Phase 5 comments / messaging / announcements
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000d1', 'comms@test.local', '{"full_name":"Comms Manager"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d2', 'va@test.local', '{"full_name":"Asha Pgt"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d3', 'vb@test.local', '{"full_name":"Bala Pgt"}', 'authenticated', 'authenticated');
update public.profiles set account_status = 'active' where email in ('comms@test.local', 'va@test.local', 'vb@test.local');
insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000d1', id from public.roles where key = 'communication_manager';
insert into public.user_roles (user_id, role_id) select u, r.id from public.roles r, unnest(array['00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000d3']::uuid[]) u where r.key = 'volunteer';
insert into public.volunteer_profiles (user_id, district_id, can_help_anything)
select u, (select id from public.districts where name_en = 'Madurai'), true from unnest(array['00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000d3']::uuid[]) u;
insert into public.requests (id, slug, category_id, title, status, district_id)
select '50000000-0000-0000-0000-000000000001', 'pgtcomms1', c.id, 'Pgt comments request', 'published', d.id
from public.assistance_categories c, public.districts d where c.key = 'reader' and d.name_en = 'Madurai';

-- ---------------- comments ----------------
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000d2"}';
select set_config('test.c1', public.post_comment('50000000-0000-0000-0000-000000000001', 'Call me on 98765 43210 or asha@mail.com',
  null, array['00000000-0000-0000-0000-0000000000d3']::uuid[])::text, true);
select is((select body from public.request_comments where id = current_setting('test.c1')::uuid), 'Call me on •••••••••• or •••@•••', 'phone numbers and emails are masked');
select throws_ok($$insert into public.request_comments (request_id, author_id, body) values ('50000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d2', 'raw 9876543210')$$,
  '42501', null, 'direct comment inserts are blocked (must go through masking)');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000d3"}';
select is((select count(*)::int from public.notifications where type = 'mention'), 1, 'mentioned volunteer is notified');
select lives_ok($$select public.post_comment('50000000-0000-0000-0000-000000000001', 'Thanks!', current_setting('test.c1')::uuid)$$, 'reply works');
select throws_ok($$select public.edit_comment(current_setting('test.c1')::uuid, 'hijack')$$, '42501', null, 'cannot edit someone else''s comment');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000d2"}';
select is((select count(*)::int from public.notifications where type = 'comment_reply'), 1, 'comment author is notified of the reply');

-- ---------------- messaging ----------------
select set_config('test.conv', public.start_conversation(null, 'Question')::text, true);
select lives_ok($$select public.send_message(current_setting('test.conv')::uuid, 'Hello coordinators')$$, 'volunteer writes to coordinators');
select throws_ok($$select public.start_conversation('00000000-0000-0000-0000-0000000000d3')$$, '42501', null, 'volunteers cannot open direct chats with other volunteers');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000d3"}';
select is((select count(*)::int from public.messages where conversation_id = current_setting('test.conv')::uuid), 0, 'other volunteers cannot read the conversation');
select throws_ok($$select public.send_message(current_setting('test.conv')::uuid, 'sneaky')$$, '42501', null, 'non-members cannot post');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000d1"}';
select is((select count(*)::int from public.my_conversations(true)), 1, 'coordinators see the support inbox');
select lives_ok($$select public.send_message(current_setting('test.conv')::uuid, 'Hi Asha, happy to help')$$, 'coordinator replies');

-- ---------------- announcements ----------------
select is((select total::int from public.preview_audience('{"district_ids": []}'::jsonb)) >= 2, true, 'audience preview counts volunteers');
select lives_ok($$select public.send_announcement('Pgt hello', 'Body', '{"tag_ids": []}'::jsonb, '{in_app}', 'pgt-key-1')$$, 'announcement sent');
select throws_ok($$select public.send_announcement('Pgt hello', 'Body', '{"tag_ids": []}'::jsonb, '{in_app}', 'pgt-key-2')$$, '22023', 'duplicate_send', 'repeat sends are blocked');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000d2"}';
select throws_ok($$select public.send_announcement('x', 'y', '{}'::jsonb, '{in_app}', 'pgt-key-3')$$, '42501', null, 'volunteers cannot send announcements');

select * from finish();
rollback;
