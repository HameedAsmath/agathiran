-- =====================================================================
-- Agathiran Trust — 0700 Privileged RPCs (Phase 1) & storage buckets
-- Every RPC: SECURITY DEFINER, empty search_path, explicit permission
-- check, cannot target the caller where that would be self-escalation,
-- and writes an audit log row.
-- =====================================================================

-- Small internal helper for audit rows written by RPCs.
create or replace function public.write_audit(
  p_action text, p_entity_type text, p_entity_id text, p_summary text,
  p_before jsonb default null, p_after jsonb default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary, before_data, after_data)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, left(p_summary, 500), p_before, p_after);
$$;
revoke execute on function public.write_audit(text, text, text, text, jsonb, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Approve a pending volunteer: status → active + volunteer role.
-- Never grants staff roles (that's assign_role, super admin only).
-- ---------------------------------------------------------------------
create or replace function public.approve_volunteer(p_user uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role uuid;
  v_before public.account_status;
begin
  if not public.has_permission('users.approve') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'You cannot approve yourself' using errcode = '42501';
  end if;

  select account_status into v_before from public.profiles where id = p_user for update;
  if v_before is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  perform set_config('agathiran.privileged', 'on', true);
  update public.profiles
     set account_status = 'active', approved_at = now(), approved_by = auth.uid()
   where id = p_user;
  perform set_config('agathiran.privileged', 'off', true);

  select id into v_role from public.roles where key = 'volunteer';
  insert into public.user_roles (user_id, role_id, assigned_by)
  values (p_user, v_role, auth.uid())
  on conflict do nothing;

  perform public.write_audit('approve_volunteer', 'profiles', p_user::text,
    coalesce(p_note, 'Volunteer approved'), jsonb_build_object('status', v_before), jsonb_build_object('status', 'active'));

  insert into public.notifications (user_id, type, title, body, link_path, dedupe_key)
  values (p_user, 'account_approved', 'Welcome to Agathiran Trust!',
          'Your volunteer account is approved. You can now offer to help with requests near you.',
          '/dashboard', 'account_approved')
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
end;
$$;

-- ---------------------------------------------------------------------
-- Change account status (disable / archive / restore).
-- ---------------------------------------------------------------------
create or replace function public.set_account_status(p_user uuid, p_status public.account_status, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before public.account_status;
begin
  if p_user = auth.uid() then
    raise exception 'You cannot change your own account status' using errcode = '42501';
  end if;
  if p_status = 'archived' and not public.has_permission('users.archive') then
    raise exception 'not_allowed' using errcode = '42501';
  elsif p_status <> 'archived' and not public.has_permission('users.manage') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  -- Only super admins may disable/archive another staff member.
  if public.is_staff(p_user) and not public.is_super_admin() then
    raise exception 'Only a Super Admin can change a staff member''s status' using errcode = '42501';
  end if;

  select account_status into v_before from public.profiles where id = p_user for update;
  if v_before is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  perform set_config('agathiran.privileged', 'on', true);
  update public.profiles
     set account_status = p_status,
         archived_at = case when p_status = 'archived' then now() when v_before = 'archived' then null else archived_at end,
         archived_by = case when p_status = 'archived' then auth.uid() when v_before = 'archived' then null else archived_by end,
         engagement_level = case when p_status = 'archived' then 'archived'::public.engagement_level
                                 when v_before = 'archived' then 'inactive'::public.engagement_level
                                 else engagement_level end
   where id = p_user;
  perform set_config('agathiran.privileged', 'off', true);

  update public.user_status_history
     set reason = p_reason
   where id = (select max(id) from public.user_status_history where user_id = p_user);

  perform public.write_audit('set_account_status', 'profiles', p_user::text,
    coalesce(p_reason, 'Status changed'), jsonb_build_object('status', v_before), jsonb_build_object('status', p_status));
end;
$$;

-- ---------------------------------------------------------------------
-- Assign / remove a role (super admin for staff roles; enforced by trigger too).
-- ---------------------------------------------------------------------
create or replace function public.assign_role(p_user uuid, p_role_key text, p_district smallint default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.roles%rowtype;
begin
  select * into v_role from public.roles where key = p_role_key and deleted_at is null;
  if v_role.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_user = auth.uid() then
    raise exception 'You cannot change your own roles' using errcode = '42501';
  end if;
  if v_role.is_staff and not public.is_super_admin() then
    raise exception 'Only a Super Admin can assign staff roles' using errcode = '42501';
  end if;
  if not v_role.is_staff and not public.has_permission('users.approve') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if not public.is_active_member(p_user) then
    raise exception 'Approve the account before assigning roles' using errcode = '22023';
  end if;

  insert into public.user_roles (user_id, role_id, scope_district_id, assigned_by)
  values (p_user, v_role.id, p_district, auth.uid())
  on conflict do nothing;
end;
$$;

create or replace function public.remove_role(p_user uuid, p_role_key text, p_district smallint default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.roles%rowtype;
begin
  select * into v_role from public.roles where key = p_role_key;
  if v_role.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_user = auth.uid() then
    raise exception 'You cannot change your own roles' using errcode = '42501';
  end if;
  if v_role.is_staff and not public.is_super_admin() then
    raise exception 'Only a Super Admin can remove staff roles' using errcode = '42501';
  end if;
  if not v_role.is_staff and not public.has_permission('users.approve') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  delete from public.user_roles
   where user_id = p_user and role_id = v_role.id
     and coalesce(scope_district_id, 0) = coalesce(p_district, 0);
end;
$$;

-- ---------------------------------------------------------------------
-- Login / presence tracking (called by the app; throttled client-side).
-- Distinguishes login activity from real engagement (tracked separately).
-- ---------------------------------------------------------------------
create or replace function public.touch_session(p_auth_session uuid, p_is_login boolean default false,
                                                p_user_agent text default null, p_is_pwa boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  insert into public.user_login_sessions (user_id, auth_session_id, user_agent, is_pwa)
  values (v_uid, p_auth_session, left(p_user_agent, 400), p_is_pwa)
  on conflict (auth_session_id) where auth_session_id is not null
  do update set last_seen_at = now()
  where public.user_login_sessions.user_id = v_uid;

  perform set_config('agathiran.privileged', 'on', true);
  update public.profiles
     set last_seen_at = now(),
         last_login_at = case when p_is_login then now() else last_login_at end,
         login_count = login_count + case when p_is_login then 1 else 0 end
   where id = v_uid;
  perform set_config('agathiran.privileged', 'off', true);
end;
$$;

-- ---------------------------------------------------------------------
-- Public impact stats for the landing page (aggregates only, no PII).
-- ---------------------------------------------------------------------
create or replace function public.public_impact_stats()
returns table (volunteers bigint, duties_completed bigint, districts bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.profiles where account_status = 'active'),
    (select count(*) from public.request_allocations where status = 'completed'),
    (select count(distinct district_id) from public.requests where status in ('published', 'completed') and district_id is not null);
$$;

-- Lock down: RPCs are callable only by signed-in users, except public stats.
revoke execute on function public.approve_volunteer(uuid, text) from public, anon;
revoke execute on function public.set_account_status(uuid, public.account_status, text) from public, anon;
revoke execute on function public.assign_role(uuid, text, smallint) from public, anon;
revoke execute on function public.remove_role(uuid, text, smallint) from public, anon;
revoke execute on function public.touch_session(uuid, boolean, text, boolean) from public, anon;
grant execute on function public.approve_volunteer(uuid, text) to authenticated;
grant execute on function public.set_account_status(uuid, public.account_status, text) to authenticated;
grant execute on function public.assign_role(uuid, text, smallint) to authenticated;
grant execute on function public.remove_role(uuid, text, smallint) to authenticated;
grant execute on function public.touch_session(uuid, boolean, text, boolean) to authenticated;
grant execute on function public.public_impact_stats() to anon, authenticated;

-- Internal trigger functions should never be callable over the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_email_change() from public, anon, authenticated;

-- =====================================================================
-- Storage buckets
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('documents', 'documents', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('request-files', 'request-files', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- documents/<user_id>/<uuid>.<ext> — owner uploads; only verification staff read others'.
create policy "documents: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "documents: owner read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "documents: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "documents: verifiers read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and public.has_permission('documents.verify'));

-- avatars/<user_id>/... — owner writes; signed-in active members read (signed URLs).
create policy "avatars: owner write" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: owner update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: members read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and public.is_active_member());
create policy "avatars: owner read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- request-files — screenshots/PDFs uploaded by staff for AI extraction.
create policy "request files: staff write" on storage.objects for insert to authenticated
  with check (bucket_id = 'request-files' and public.has_permission('requests.create'));
create policy "request files: staff read" on storage.objects for select to authenticated
  using (bucket_id = 'request-files' and public.has_permission('requests.create'));
