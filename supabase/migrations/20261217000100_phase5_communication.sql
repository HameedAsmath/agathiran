-- =====================================================================
-- Agathiran Trust — Phase 5: comments, messaging, announcements,
-- notification dispatch, reminders, realtime.
-- =====================================================================

-- Notifications: params for bilingual rendering + dispatch bookkeeping.
alter table public.notifications
  add column params jsonb not null default '{}'::jsonb check (pg_column_size(params) < 2048),
  add column dispatched_at timestamptz;
create index notifications_dispatch_idx on public.notifications (created_at) where dispatched_at is null;

-- Volunteers can see each other's first names in comments via member_directory;
-- never contact details. Mask phone numbers / emails typed into public text.
create or replace function public.mask_contacts(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
           regexp_replace(p, '(\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}', '••••••••••', 'g'),
           '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '•••@•••', 'g');
$$;

-- =====================================================================
-- Comments
-- =====================================================================
create or replace function public.post_comment(p_request uuid, p_body text, p_parent uuid default null, p_mentions uuid[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  r public.requests%rowtype;
  v_id uuid;
  v_parent_author uuid;
  v_name text;
  m uuid;
begin
  if v_uid is null or not public.is_active_member(v_uid) then raise exception 'not_active' using errcode = '42501'; end if;
  select * into r from public.requests where id = p_request and status = 'published' and deleted_at is null;
  if r.id is null then raise exception 'not_open' using errcode = '22023'; end if;
  if length(trim(coalesce(p_body, ''))) = 0 then raise exception 'empty' using errcode = '22023'; end if;
  if p_parent is not null then
    select author_id into v_parent_author from public.request_comments where id = p_parent and request_id = p_request and deleted_at is null;
    if v_parent_author is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;

  insert into public.request_comments (request_id, author_id, parent_id, body)
  values (p_request, v_uid, p_parent, left(public.mask_contacts(trim(p_body)), 2000))
  returning id into v_id;

  select coalesce(nullif(display_name, ''), split_part(full_name, ' ', 1)) into v_name from public.profiles where id = v_uid;
  insert into public.user_activity_events (user_id, event_type, request_id) values (v_uid, 'comment_posted', p_request);

  foreach m in array coalesce(p_mentions, '{}') loop
    if m <> v_uid and public.is_active_member(m) then
      insert into public.comment_mentions (comment_id, mentioned_user_id) values (v_id, m) on conflict do nothing;
      insert into public.notifications (user_id, type, title, body, link_path, request_id, actor_id, dedupe_key, params)
      values (m, 'mention', v_name || ' mentioned you', left(trim(p_body), 200), '/opportunities/' || r.slug || '#c-' || v_id, r.id, v_uid,
              'mention:' || v_id, jsonb_build_object('actor', v_name, 'request', r.title))
      on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
    end if;
  end loop;

  if v_parent_author is not null and v_parent_author <> v_uid and not (v_parent_author = any (coalesce(p_mentions, '{}'))) then
    insert into public.notifications (user_id, type, title, body, link_path, request_id, actor_id, dedupe_key, params)
    values (v_parent_author, 'comment_reply', v_name || ' replied to you', left(trim(p_body), 200), '/opportunities/' || r.slug || '#c-' || v_id,
            r.id, v_uid, 'reply:' || v_id, jsonb_build_object('actor', v_name, 'request', r.title))
    on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  end if;
  return v_id;
end;
$$;

create or replace function public.edit_comment(p_comment uuid, p_body text default null, p_delete boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.request_comments%rowtype;
begin
  select * into c from public.request_comments where id = p_comment and deleted_at is null for update;
  if c.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.author_id <> auth.uid() and not public.has_permission('comments.moderate') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_delete then
    update public.request_comments set deleted_at = now(), deleted_by = auth.uid() where id = p_comment;
  else
    if length(trim(coalesce(p_body, ''))) = 0 then raise exception 'empty' using errcode = '22023'; end if;
    if c.author_id <> auth.uid() then raise exception 'not_allowed' using errcode = '42501'; end if;
    update public.request_comments set body = left(public.mask_contacts(trim(p_body)), 2000), edited_at = now() where id = p_comment;
  end if;
end;
$$;

-- Comment writes only through post_comment / edit_comment (contact masking, notifications).
drop policy "members post comments" on public.request_comments;
drop policy "authors edit comments" on public.request_comments;
drop policy "moderators manage comments" on public.request_comments;
drop policy "authors add mentions" on public.comment_mentions;

-- =====================================================================
-- Messaging. Volunteers write to a shared "coordinators" inbox (support
-- conversation); staff with messages.send can read and reply to those.
-- Staff can open direct conversations with any active member.
-- =====================================================================
create or replace function public.can_read_conversation(conv uuid, uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_conversation_member(conv, uid)
      or (exists (select 1 from public.conversations c where c.id = conv and c.kind = 'support')
          and public.has_permission('messages.send', uid));
$$;

drop policy "members read conversations" on public.conversations;
create policy "members or support staff read conversations" on public.conversations for select to authenticated
  using (public.can_read_conversation(id));
drop policy "members read messages" on public.messages;
create policy "members or support staff read messages" on public.messages for select to authenticated
  using (public.can_read_conversation(conversation_id));
drop policy "members read membership" on public.conversation_members;
create policy "members or support staff read membership" on public.conversation_members for select to authenticated
  using (public.can_read_conversation(conversation_id));
-- All message writes go through send_message().
drop policy "members send messages" on public.messages;

create or replace function public.start_conversation(p_with uuid default null, p_title text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_conv uuid;
begin
  if v_uid is null or not public.is_active_member(v_uid) then raise exception 'not_active' using errcode = '42501'; end if;

  if p_with is null then
    -- Volunteer → coordinators: reuse their open support conversation.
    select c.id into v_conv from public.conversations c join public.conversation_members m on m.conversation_id = c.id
     where c.kind = 'support' and m.user_id = v_uid order by c.created_at desc limit 1;
    if v_conv is null then
      insert into public.conversations (kind, title, created_by) values ('support', left(p_title, 160), v_uid) returning id into v_conv;
      insert into public.conversation_members (conversation_id, user_id, role) values (v_conv, v_uid, 'member');
    end if;
    return v_conv;
  end if;

  if not public.has_permission('messages.send') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_with = v_uid or not public.is_active_member(p_with) then raise exception 'invalid_recipient' using errcode = '22023'; end if;
  select c.id into v_conv from public.conversations c
   where c.kind = 'direct'
     and exists (select 1 from public.conversation_members a where a.conversation_id = c.id and a.user_id = v_uid)
     and exists (select 1 from public.conversation_members b where b.conversation_id = c.id and b.user_id = p_with)
   limit 1;
  if v_conv is null then
    insert into public.conversations (kind, title, created_by) values ('direct', left(p_title, 160), v_uid) returning id into v_conv;
    insert into public.conversation_members (conversation_id, user_id, role) values (v_conv, v_uid, 'staff'), (v_conv, p_with, 'member');
  end if;
  return v_conv;
end;
$$;

create or replace function public.send_message(p_conversation uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  c public.conversations%rowtype;
  v_id uuid;
  v_name text;
  rec record;
begin
  if v_uid is null or not public.is_active_member(v_uid) then raise exception 'not_active' using errcode = '42501'; end if;
  if length(trim(coalesce(p_body, ''))) = 0 then raise exception 'empty' using errcode = '22023'; end if;
  select * into c from public.conversations where id = p_conversation;
  if c.id is null or not public.can_read_conversation(p_conversation, v_uid) then raise exception 'not_allowed' using errcode = '42501'; end if;

  -- A coordinator replying in the support inbox joins the conversation.
  insert into public.conversation_members (conversation_id, user_id, role)
  values (p_conversation, v_uid, case when public.is_staff(v_uid) then 'staff' else 'member' end)
  on conflict do nothing;

  insert into public.messages (conversation_id, sender_id, body) values (p_conversation, v_uid, left(trim(p_body), 4000)) returning id into v_id;
  update public.conversation_members set last_read_at = now() where conversation_id = p_conversation and user_id = v_uid;
  insert into public.user_activity_events (user_id, event_type) values (v_uid, 'message_sent');

  select coalesce(nullif(display_name, ''), split_part(full_name, ' ', 1)) into v_name from public.profiles where id = v_uid;
  for rec in select m.user_id from public.conversation_members m where m.conversation_id = p_conversation and m.user_id <> v_uid and not m.muted loop
    insert into public.notifications (user_id, type, title, body, link_path, actor_id, dedupe_key, params)
    values (rec.user_id, 'direct_message', 'New message from ' || v_name, left(trim(p_body), 200), '/messages/' || p_conversation, v_uid,
            -- one unread-message notification per conversation per hour
            'msg:' || p_conversation || ':' || to_char(now(), 'YYYYMMDDHH24'), jsonb_build_object('actor', v_name))
    on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  end loop;
  return v_id;
end;
$$;

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.conversation_members set last_read_at = now()
   where conversation_id = p_conversation and user_id = auth.uid();
  update public.notifications set read_at = now()
   where user_id = auth.uid() and type = 'direct_message' and read_at is null and link_path = '/messages/' || p_conversation;
$$;

-- Conversation list with last message + unread count for the caller.
create or replace function public.my_conversations(p_support_inbox boolean default false)
returns table (id uuid, kind public.conversation_kind, title text, other_name text, last_message text, last_message_at timestamptz, unread bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.kind, c.title,
         coalesce(
           (select string_agg(coalesce(nullif(p.display_name, ''), p.full_name), ', ')
              from public.conversation_members m join public.profiles p on p.id = m.user_id
             where m.conversation_id = c.id and m.user_id <> auth.uid() and (c.kind <> 'support' or m.role = 'member')),
           'Coordinators') as other_name,
         (select left(x.body, 120) from public.messages x where x.conversation_id = c.id and x.deleted_at is null order by x.created_at desc limit 1),
         c.last_message_at,
         (select count(*) from public.messages x
           where x.conversation_id = c.id and x.sender_id <> auth.uid()
             and x.created_at > coalesce((select m.last_read_at from public.conversation_members m where m.conversation_id = c.id and m.user_id = auth.uid()), '-infinity'))
  from public.conversations c
  where case when p_support_inbox then c.kind = 'support' and public.has_permission('messages.send')
             else public.is_conversation_member(c.id) end
  order by c.last_message_at desc nulls last
  limit 100;
$$;

-- =====================================================================
-- Matching volunteers for a published request + announcements
-- =====================================================================
create or replace function public.audience_ids(p_filter jsonb)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.profiles p
  left join public.volunteer_profiles v on v.user_id = p.id
  where p.account_status = 'active'
    and exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id where ur.user_id = p.id and r.key = 'volunteer')
    and (p_filter -> 'district_ids' is null or jsonb_array_length(p_filter -> 'district_ids') = 0
         or v.district_id in (select (jsonb_array_elements_text(p_filter -> 'district_ids'))::smallint)
         or exists (select 1 from public.volunteer_districts vd where vd.user_id = p.id
                    and vd.district_id in (select (jsonb_array_elements_text(p_filter -> 'district_ids'))::smallint))
         or exists (select 1 from public.volunteer_locations vl join public.supported_locations sl on sl.id = vl.location_id
                    where vl.user_id = p.id and sl.district_id in (select (jsonb_array_elements_text(p_filter -> 'district_ids'))::smallint)))
    and (p_filter -> 'languages' is null or jsonb_array_length(p_filter -> 'languages') = 0
         or exists (select 1 from public.volunteer_languages vl where vl.user_id = p.id
                    and vl.language_code in (select jsonb_array_elements_text(p_filter -> 'languages'))))
    and (p_filter -> 'category_ids' is null or jsonb_array_length(p_filter -> 'category_ids') = 0 or coalesce(v.can_help_anything, false)
         or exists (select 1 from public.volunteer_categories vc where vc.user_id = p.id
                    and vc.category_id in (select (jsonb_array_elements_text(p_filter -> 'category_ids'))::smallint)))
    and (p_filter -> 'tag_ids' is null or jsonb_array_length(p_filter -> 'tag_ids') = 0
         or exists (select 1 from public.user_tag_assignments ta where ta.user_id = p.id
                    and ta.tag_id in (select (jsonb_array_elements_text(p_filter -> 'tag_ids'))::uuid)))
    and (nullif(p_filter ->> 'interested_in', '') is null
         or exists (select 1 from public.request_interests i where i.volunteer_id = p.id
                    and i.request_id = (p_filter ->> 'interested_in')::uuid and i.status <> 'withdrawn'))
    and (nullif(p_filter ->> 'engagement', '') is null or p.engagement_level::text = p_filter ->> 'engagement');
$$;
revoke execute on function public.audience_ids(jsonb) from public, anon, authenticated;

create or replace function public.preview_audience(p_filter jsonb)
returns table (total bigint, sample text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.has_permission('messages.bulk') or public.has_permission('notifications.send')) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select count(*), (array_agg(p.full_name order by p.full_name))[1:8]
    from public.audience_ids(p_filter) a join public.profiles p on p.id = a;
end;
$$;

create or replace function public.send_announcement(p_title text, p_body text, p_filter jsonb, p_channels public.notification_channel[],
                                                     p_idempotency_key text, p_request uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count int;
begin
  if not public.has_permission('messages.bulk') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if length(trim(coalesce(p_title, ''))) < 3 or length(trim(coalesce(p_body, ''))) < 1 then raise exception 'empty' using errcode = '22023'; end if;
  -- Safeguard: the same announcement can't be sent twice within 10 minutes.
  if exists (select 1 from public.admin_announcements a where a.title = trim(p_title) and a.body = trim(p_body)
             and a.audience_filter = p_filter and a.created_at > now() - interval '10 minutes' and a.status = 'sent') then
    raise exception 'duplicate_send' using errcode = '22023';
  end if;
  begin
    insert into public.admin_announcements (title, body, audience_filter, channels, idempotency_key, request_id, created_by, status)
    values (trim(p_title), trim(p_body), p_filter, p_channels, p_idempotency_key, p_request, auth.uid(), 'sending')
    returning id into v_id;
  exception when unique_violation then
    raise exception 'duplicate_send' using errcode = '22023';
  end;

  insert into public.announcement_recipients (announcement_id, user_id) select v_id, a from public.audience_ids(p_filter) a;
  get diagnostics v_count = row_count;

  insert into public.notifications (user_id, type, title, body, link_path, request_id, actor_id, dedupe_key, params)
  select ar.user_id, 'announcement', trim(p_title), left(trim(p_body), 1000),
         coalesce('/opportunities/' || (select slug from public.requests where id = p_request), '/notifications'),
         p_request, auth.uid(), 'ann:' || v_id, jsonb_build_object('channels', to_jsonb(p_channels))
  from public.announcement_recipients ar where ar.announcement_id = v_id
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;

  update public.admin_announcements set status = 'sent', sent_at = now(), recipient_count = v_count where id = v_id;
  perform public.write_audit('send_announcement', 'admin_announcements', v_id::text, v_count || ' recipients: ' || left(p_title, 100));
  return jsonb_build_object('id', v_id, 'recipients', v_count);
end;
$$;

-- Notify matching volunteers about a published request (dry run previews the audience).
create or replace function public.notify_matching_volunteers(p_request uuid, p_dry_run boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.requests%rowtype;
  v_filter jsonb;
  v_total int;
  v_sent int := 0;
begin
  select * into r from public.requests where id = p_request and status = 'published';
  if r.id is null then raise exception 'not_open' using errcode = '22023'; end if;
  if not public.has_permission_in('notifications.send', r.district_id) and not public.has_permission_in('requests.publish', r.district_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  v_filter := jsonb_build_object(
    'district_ids', case when r.district_id is null then '[]'::jsonb else jsonb_build_array(r.district_id) end,
    'category_ids', jsonb_build_array(r.category_id),
    'languages', case when r.writing_language is null then '[]'::jsonb else jsonb_build_array(r.writing_language) end);
  select count(*) into v_total from public.audience_ids(v_filter);
  if p_dry_run then
    return jsonb_build_object('total', v_total,
      'sample', (select to_jsonb((array_agg(p.full_name order by p.full_name))[1:8]) from public.audience_ids(v_filter) a join public.profiles p on p.id = a));
  end if;
  insert into public.notifications (user_id, type, title, body, link_path, request_id, actor_id, dedupe_key, params)
  select a, case when r.urgency = 'urgent' then 'urgent_request' else 'new_request_nearby' end,
         'Someone near you needs help', r.title, '/opportunities/' || r.slug, r.id, auth.uid(), 'newreq:' || r.id,
         jsonb_build_object('request', r.title)
  from public.audience_ids(v_filter) a
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_sent = row_count;
  perform public.write_audit('notify_matching', 'requests', r.id::text, v_sent || ' volunteers notified');
  return jsonb_build_object('total', v_total, 'sent', v_sent);
end;
$$;

-- =====================================================================
-- Reminders before assignments (added to the lifecycle job).
-- =====================================================================
create or replace function public.queue_assignment_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int := 0;
  v_added int;
begin
  -- 24 hours before
  insert into public.notifications (user_id, type, title, body, link_path, request_id, dedupe_key, params)
  select a.volunteer_id, 'assignment_reminder', 'Reminder: you are helping tomorrow', r.title, '/dashboard', r.id, 'remind24:' || a.id,
         jsonb_build_object('request', r.title, 'date', d.on_date, 'when', 'tomorrow')
  from public.request_allocations a
  join public.request_dates d on d.id = a.request_date_id
  join public.requests r on r.id = a.request_id
  where a.status = 'accepted'
    and ((d.on_date + coalesce(d.start_time, r.default_start_time, '09:00'::time)) at time zone 'Asia/Kolkata') between now() + interval '20 hours' and now() + interval '26 hours'
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_added = row_count; v_n := v_n + v_added;
  -- 3 hours before
  insert into public.notifications (user_id, type, title, body, link_path, request_id, dedupe_key, params)
  select a.volunteer_id, 'assignment_reminder', 'Reminder: you are helping soon', r.title, '/dashboard', r.id, 'remind3:' || a.id,
         jsonb_build_object('request', r.title, 'date', d.on_date, 'when', 'soon')
  from public.request_allocations a
  join public.request_dates d on d.id = a.request_date_id
  join public.requests r on r.id = a.request_id
  where a.status = 'accepted'
    and ((d.on_date + coalesce(d.start_time, r.default_start_time, '09:00'::time)) at time zone 'Asia/Kolkata') between now() + interval '1 hour' and now() + interval '4 hours'
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_added = row_count; v_n := v_n + v_added;
  return v_n;
end;
$$;
revoke execute on function public.queue_assignment_reminders() from public, anon, authenticated;
select cron.schedule('agathiran-reminders', '*/15 * * * *', $$select public.queue_assignment_reminders()$$);

-- =====================================================================
-- Dispatch: pg_cron + pg_net call the app's dispatcher every minute.
-- The URL and secret live in a schema that is NOT exposed through the API.
-- =====================================================================
create extension if not exists pg_net;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.job_config (
  key   text primary key,
  value text not null
);
revoke all on private.job_config from public, anon, authenticated;

create or replace function private.call_dispatcher()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text := (select value from private.job_config where key = 'dispatch_url');
  v_secret text := (select value from private.job_config where key = 'cron_secret');
begin
  if v_url is null or v_secret is null then return; end if;
  if not exists (select 1 from public.notifications where dispatched_at is null and created_at > now() - interval '2 days') then return; end if;
  perform net.http_post(url := v_url, headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
                        body := '{}'::jsonb, timeout_milliseconds := 20000);
end;
$$;
select cron.schedule('agathiran-dispatch', '* * * * *', $$select private.call_dispatcher()$$);

-- Realtime: deliver new messages and notifications instantly (RLS still applies).
alter publication supabase_realtime add table public.messages, public.notifications;

-- Mark notifications read (bulk).
create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids));
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'post_comment(uuid, text, uuid, uuid[])', 'edit_comment(uuid, text, boolean)',
    'start_conversation(uuid, text)', 'send_message(uuid, text)', 'mark_conversation_read(uuid)',
    'my_conversations(boolean)', 'preview_audience(jsonb)',
    'send_announcement(text, text, jsonb, public.notification_channel[], text, uuid)',
    'notify_matching_volunteers(uuid, boolean)', 'mark_notifications_read(uuid[])', 'can_read_conversation(uuid, uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
