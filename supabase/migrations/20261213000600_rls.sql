-- =====================================================================
-- Agathiran Trust — 0600 Row Level Security
--
-- Principles:
--  * RLS enabled on EVERY table. No policy = no access.
--  * Permission checks use has_permission()/has_permission_in() (SECURITY DEFINER).
--  * Anonymous visitors can only read: published requests (non-private columns),
--    their dates, reference data, public settings and active poster templates.
--  * Writes that need multi-row consistency (interest, allocation, approval)
--    go through SECURITY DEFINER RPCs that re-check permissions.
-- =====================================================================

do $$
declare t text;
begin
  for t in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Anonymous role: strip default privileges, then grant back only what's public.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
grant select on public.districts, public.supported_locations, public.assistance_categories,
  public.languages, public.app_settings, public.requests, public.request_dates,
  public.request_requirements, public.poster_templates, public.request_date_fill to anon;

-- ---------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------
create policy "districts readable" on public.districts for select using (true);
create policy "districts managed" on public.districts for all to authenticated
  using (public.has_permission('locations.manage')) with check (public.has_permission('locations.manage'));

create policy "locations readable" on public.supported_locations for select using (true);
create policy "locations managed" on public.supported_locations for all to authenticated
  using (public.has_permission('locations.manage')) with check (public.has_permission('locations.manage'));

create policy "categories readable" on public.assistance_categories for select using (true);
create policy "categories managed" on public.assistance_categories for all to authenticated
  using (public.has_permission('categories.manage')) with check (public.has_permission('categories.manage'));

create policy "languages readable" on public.languages for select using (true);
create policy "languages managed" on public.languages for all to authenticated
  using (public.has_permission('settings.manage')) with check (public.has_permission('settings.manage'));

create policy "public settings readable" on public.app_settings for select
  using (is_public or public.has_permission('settings.manage'));
create policy "settings managed" on public.app_settings for all to authenticated
  using (public.has_permission('settings.manage')) with check (public.has_permission('settings.manage'));

-- ---------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------
create policy "read own profile" on public.profiles for select to authenticated
  using (id = auth.uid());
create policy "staff read profiles" on public.profiles for select to authenticated
  using (public.has_permission('users.view') or public.has_permission('volunteers.view'));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "staff update profiles" on public.profiles for update to authenticated
  using (public.has_permission('users.manage')) with check (public.has_permission('users.manage'));

-- Column-level: users may only edit harmless columns directly.
revoke update on public.profiles from authenticated;
grant update (full_name, display_name, avatar_path, preferred_locale, onboarding_step,
              onboarding_done_at, privacy_accepted_at)
  on public.profiles to authenticated;
revoke insert, delete on public.profiles from authenticated;

-- Minimal directory for @mentions and message headers. Runs as owner (bypasses RLS)
-- but exposes only non-sensitive columns of ACTIVE users, to signed-in users only.
create view public.member_directory as
select
  p.id,
  coalesce(nullif(p.display_name, ''), split_part(p.full_name, ' ', 1)) as display_name,
  case when coalesce(v.show_photo_publicly, true) then p.avatar_path end as avatar_path,
  public.is_staff(p.id) as is_staff
from public.profiles p
left join public.volunteer_profiles v on v.user_id = p.id
where p.account_status = 'active';

revoke all on public.member_directory from anon, public;
grant select on public.member_directory to authenticated;

-- ---------------------------------------------------------------------
-- RBAC tables
-- ---------------------------------------------------------------------
create policy "permissions readable" on public.permissions for select to authenticated using (true);

create policy "roles readable by staff" on public.roles for select to authenticated
  using (public.is_staff() or exists (select 1 from public.user_roles ur where ur.role_id = roles.id and ur.user_id = auth.uid()));
create policy "roles managed by super admin" on public.roles for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

create policy "role permissions readable by staff" on public.role_permissions for select to authenticated
  using (public.is_staff());
create policy "role permissions managed by super admin" on public.role_permissions for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

create policy "read own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_permission('users.view'));
create policy "assign roles" on public.user_roles for insert to authenticated
  with check (public.has_permission('users.approve'));       -- staff roles further restricted by trigger
create policy "remove roles" on public.user_roles for delete to authenticated
  using (public.has_permission('users.approve'));

create policy "read own permissions" on public.user_permissions for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());
create policy "super admin grants permissions" on public.user_permissions for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

create policy "status history visible" on public.user_status_history for select to authenticated
  using (user_id = auth.uid() or public.has_permission('users.view'));

-- ---------------------------------------------------------------------
-- Tags (never grant permissions)
-- ---------------------------------------------------------------------
create policy "tags readable by staff" on public.tags for select to authenticated
  using (public.has_permission('tags.manage') or public.has_permission('tags.assign') or public.has_permission('users.view'));
create policy "tags managed" on public.tags for all to authenticated
  using (public.has_permission('tags.manage')) with check (public.has_permission('tags.manage'));

create policy "tag assignments readable" on public.user_tag_assignments for select to authenticated
  using (public.has_permission('users.view') or public.has_permission('tags.assign'));
create policy "tag assignments managed" on public.user_tag_assignments for all to authenticated
  using (public.has_permission('tags.assign')) with check (public.has_permission('tags.assign'));

-- ---------------------------------------------------------------------
-- Volunteer data
-- ---------------------------------------------------------------------
create policy "own volunteer profile" on public.volunteer_profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "staff read volunteer contact" on public.volunteer_profiles for select to authenticated
  using (public.has_permission('volunteers.view_contact') or public.has_permission('documents.verify'));
create policy "staff update volunteer profile" on public.volunteer_profiles for update to authenticated
  using (public.has_permission('users.manage') or public.has_permission('documents.verify'))
  with check (public.has_permission('users.manage') or public.has_permission('documents.verify'));

do $$
declare t text;
begin
  foreach t in array array['volunteer_locations', 'volunteer_districts', 'volunteer_categories',
                           'volunteer_languages', 'volunteer_availability_dates']
  loop
    execute format($f$create policy "own rows" on public.%I for all to authenticated
      using (user_id = auth.uid()) with check (user_id = auth.uid())$f$, t);
    execute format($f$create policy "staff read" on public.%I for select to authenticated
      using (public.has_permission('volunteers.view'))$f$, t);
    execute format($f$create policy "staff manage" on public.%I for all to authenticated
      using (public.has_permission('users.manage')) with check (public.has_permission('users.manage'))$f$, t);
  end loop;
end $$;

create policy "own onboarding draft" on public.onboarding_drafts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Documents: owner + verification staff only. Access is additionally logged by the app.
create policy "own documents" on public.uploaded_documents for select to authenticated
  using (owner_id = auth.uid() and deleted_at is null);
create policy "upload own documents" on public.uploaded_documents for insert to authenticated
  with check (owner_id = auth.uid() and kind in ('address_proof', 'id_proof') and review_status = 'pending');
create policy "verification staff read documents" on public.uploaded_documents for select to authenticated
  using (public.has_permission('documents.verify'));
create policy "verification staff review documents" on public.uploaded_documents for update to authenticated
  using (public.has_permission('documents.verify')) with check (public.has_permission('documents.verify'));
create policy "staff attach request documents" on public.uploaded_documents for insert to authenticated
  with check (owner_id = auth.uid() and kind = 'request_attachment' and public.has_permission('requests.create'));

create policy "document access logs readable" on public.document_access_logs for select to authenticated
  using (public.has_permission('audit.view'));
create policy "verifiers log access" on public.document_access_logs for insert to authenticated
  with check (accessed_by = auth.uid() and public.has_permission('documents.verify'));

-- ---------------------------------------------------------------------
-- Requests
-- ---------------------------------------------------------------------
-- Is the current user involved in this request (interest or allocation)?
create or replace function public.is_request_participant(req uuid, uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.request_interests i where i.request_id = req and i.volunteer_id = uid)
      or exists (select 1 from public.request_allocations a where a.request_id = req and a.volunteer_id = uid);
$$;

create policy "published requests are public" on public.requests for select
  using (status = 'published' and deleted_at is null);
create policy "participants see their requests" on public.requests for select to authenticated
  using (deleted_at is null and public.is_request_participant(id));
create policy "staff see requests" on public.requests for select to authenticated
  using (public.has_permission_in('requests.view_all', district_id)
         or (created_by = auth.uid() and public.has_permission('requests.create')));
create policy "staff create requests" on public.requests for insert to authenticated
  with check (public.has_permission_in('requests.create', district_id) and created_by = auth.uid());
create policy "staff edit requests" on public.requests for update to authenticated
  using (public.has_permission_in('requests.edit', district_id)
         or (created_by = auth.uid() and status = 'draft' and public.has_permission('requests.create')))
  with check (public.has_permission_in('requests.edit', district_id)
         or (created_by = auth.uid() and status = 'draft' and public.has_permission('requests.create')));
create policy "staff delete draft requests" on public.requests for delete to authenticated
  using (public.has_permission_in('requests.delete', district_id) and status = 'draft');

-- Publishing / status changes must use the publish RPC (validates fields, records history).
create or replace function public.guard_request_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() is null or auth.role() = 'service_role' then
    return new;
  end if;
  if current_setting('agathiran.privileged', true) = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' and new.status <> 'draft' then
    raise exception 'New requests start as drafts' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    raise exception 'Use the publish / close actions to change a request''s status' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger requests_status_guard before insert or update on public.requests
  for each row execute function public.guard_request_status();

create policy "private details for authorised staff" on public.request_private_details for select to authenticated
  using (public.has_permission('requests.view_private'));
create policy "private details managed" on public.request_private_details for all to authenticated
  using (public.has_permission('requests.view_private') and public.has_permission('requests.edit'))
  with check (public.has_permission('requests.view_private') and public.has_permission('requests.edit'));
-- Creators of a draft may write private details for it.
create policy "creator writes draft private details" on public.request_private_details for insert to authenticated
  with check (exists (select 1 from public.requests r where r.id = request_id and r.created_by = auth.uid()
                      and public.has_permission('requests.create')));

create policy "dates visible with request" on public.request_dates for select
  using (exists (select 1 from public.requests r where r.id = request_id));
create policy "dates managed with request" on public.request_dates for all to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id
                 and (public.has_permission_in('requests.edit', r.district_id)
                      or (r.created_by = auth.uid() and r.status = 'draft'))))
  with check (exists (select 1 from public.requests r where r.id = request_id
                 and (public.has_permission_in('requests.edit', r.district_id)
                      or (r.created_by = auth.uid() and r.status = 'draft'))));

create policy "requirements visible with request" on public.request_requirements for select
  using (exists (select 1 from public.requests r where r.id = request_id));
create policy "requirements managed with request" on public.request_requirements for all to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id
                 and (public.has_permission_in('requests.edit', r.district_id)
                      or (r.created_by = auth.uid() and r.status = 'draft'))))
  with check (exists (select 1 from public.requests r where r.id = request_id
                 and (public.has_permission_in('requests.edit', r.district_id)
                      or (r.created_by = auth.uid() and r.status = 'draft'))));

-- Interests: read own / staff. Writes go through RPCs (Phase 4) — no direct insert policy.
create policy "own interests" on public.request_interests for select to authenticated
  using (volunteer_id = auth.uid());
create policy "staff see interests" on public.request_interests for select to authenticated
  using (public.has_permission('interests.view'));

create policy "own interest dates" on public.request_interest_dates for select to authenticated
  using (exists (select 1 from public.request_interests i where i.id = interest_id
                 and (i.volunteer_id = auth.uid() or public.has_permission('interests.view'))));

create policy "own allocations" on public.request_allocations for select to authenticated
  using (volunteer_id = auth.uid());
create policy "staff see allocations" on public.request_allocations for select to authenticated
  using (public.has_permission('interests.view') or public.has_permission('allocations.manage'));

create policy "allocation history visible" on public.allocation_history for select to authenticated
  using (exists (select 1 from public.request_allocations a where a.id = allocation_id
                 and (a.volunteer_id = auth.uid() or public.has_permission('allocations.manage'))));

create policy "own withdrawals" on public.allocation_withdrawals for select to authenticated
  using (volunteer_id = auth.uid() or public.has_permission('allocations.manage'));

create policy "external assignments visible to staff" on public.external_assignments for select to authenticated
  using (public.has_permission('requests.view_all') or public.has_permission('external_assignments.manage'));
create policy "external assignments managed" on public.external_assignments for all to authenticated
  using (public.has_permission('external_assignments.manage'))
  with check (public.has_permission('external_assignments.manage') and recorded_by = auth.uid());

create policy "completion visible to staff" on public.request_completion_records for select to authenticated
  using (public.has_permission('requests.view_all') or public.has_permission('requests.complete'));
create policy "completion recorded" on public.request_completion_records for insert to authenticated
  with check (public.has_permission('requests.complete') and confirmed_by = auth.uid());

create policy "status history visible to staff" on public.request_status_history for select to authenticated
  using (public.has_permission('requests.view_all'));

create policy "record own share" on public.request_share_events for insert to authenticated
  with check (user_id = auth.uid());
create policy "share analytics" on public.request_share_events for select to authenticated
  using (public.has_permission('analytics.view'));

-- ---------------------------------------------------------------------
-- Comments & mentions (active members only; never anonymous)
-- ---------------------------------------------------------------------
create policy "members read comments" on public.request_comments for select to authenticated
  using (public.is_active_member() and exists (select 1 from public.requests r where r.id = request_id));
create policy "members post comments" on public.request_comments for insert to authenticated
  with check (author_id = auth.uid() and public.is_active_member()
              and exists (select 1 from public.requests r where r.id = request_id and r.status = 'published'));
create policy "authors edit comments" on public.request_comments for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "moderators manage comments" on public.request_comments for update to authenticated
  using (public.has_permission('comments.moderate')) with check (public.has_permission('comments.moderate'));

create policy "mentions visible" on public.comment_mentions for select to authenticated
  using (mentioned_user_id = auth.uid() or public.has_permission('comments.moderate')
         or exists (select 1 from public.request_comments c where c.id = comment_id and c.author_id = auth.uid()));
create policy "authors add mentions" on public.comment_mentions for insert to authenticated
  with check (exists (select 1 from public.request_comments c where c.id = comment_id and c.author_id = auth.uid()));

-- ---------------------------------------------------------------------
-- Messaging: only conversation members. Conversations are created via RPC.
-- ---------------------------------------------------------------------
create policy "members read conversations" on public.conversations for select to authenticated
  using (public.is_conversation_member(id));

create policy "members read membership" on public.conversation_members for select to authenticated
  using (public.is_conversation_member(conversation_id));
create policy "members update own read state" on public.conversation_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.conversation_members from authenticated;
grant update (last_read_at, muted) on public.conversation_members to authenticated;

create policy "members read messages" on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id));
create policy "members send messages" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_active_member() and public.is_conversation_member(conversation_id));
create policy "senders edit messages" on public.messages for update to authenticated
  using (sender_id = auth.uid()) with check (sender_id = auth.uid());

create policy "bulk messaging staff" on public.admin_announcements for all to authenticated
  using (public.has_permission('messages.bulk')) with check (public.has_permission('messages.bulk'));
create policy "bulk recipients staff" on public.announcement_recipients for select to authenticated
  using (public.has_permission('messages.bulk'));

-- ---------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------
create policy "own notifications" on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy "mark own notifications read" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update, insert, delete on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "own notification preferences" on public.notification_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own push subscriptions" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "email logs for staff" on public.email_delivery_logs for select to authenticated
  using (public.has_permission('email_logs.view'));
create policy "push logs for staff" on public.push_delivery_logs for select to authenticated
  using (public.has_permission('email_logs.view'));

-- ---------------------------------------------------------------------
-- Activity / engagement
-- ---------------------------------------------------------------------
create policy "own sessions" on public.user_login_sessions for select to authenticated
  using (user_id = auth.uid() or public.has_permission('users.view'));

create policy "record own activity" on public.user_activity_events for insert to authenticated
  with check (user_id = auth.uid());
create policy "read activity" on public.user_activity_events for select to authenticated
  using (user_id = auth.uid() or public.has_permission('analytics.view'));

-- Suspicious flags: NEVER visible to the flagged user.
create policy "flags visible to authorised staff" on public.suspicious_user_flags for select to authenticated
  using (public.has_permission('flags.view') and user_id <> auth.uid());
create policy "flags created by staff" on public.suspicious_user_flags for insert to authenticated
  with check (public.has_permission('flags.manage') and flagged_by = auth.uid() and user_id <> auth.uid());
create policy "flags resolved by staff" on public.suspicious_user_flags for update to authenticated
  using (public.has_permission('flags.manage') and user_id <> auth.uid())
  with check (public.has_permission('flags.manage') and user_id <> auth.uid());

create policy "alerts visible to staff" on public.admin_alerts for select to authenticated
  using (public.has_permission('alerts.view') and (district_id is null or public.has_permission_in('alerts.view', district_id)));
create policy "alerts resolved by staff" on public.admin_alerts for update to authenticated
  using (public.has_permission('alerts.view')) with check (public.has_permission('alerts.view'));

-- ---------------------------------------------------------------------
-- Posters
-- ---------------------------------------------------------------------
create policy "active templates readable" on public.poster_templates for select
  using (is_active or public.has_permission('posters.manage'));
create policy "templates managed" on public.poster_templates for all to authenticated
  using (public.has_permission('posters.manage')) with check (public.has_permission('posters.manage'));

create policy "posters readable with request" on public.generated_posters for select to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id));
create policy "posters created by publishers" on public.generated_posters for insert to authenticated
  with check (created_by = auth.uid() and (public.has_permission('requests.publish') or public.has_permission('posters.manage')));

-- ---------------------------------------------------------------------
-- Audit logs: read-only for auditors. Inserts come from triggers / server.
-- ---------------------------------------------------------------------
create policy "auditors read logs" on public.audit_logs for select to authenticated
  using (public.has_permission('audit.view'));
revoke insert, update, delete on public.audit_logs from authenticated;

-- Views: staff-only engagement summary.
revoke all on public.user_engagement_summary from anon, public;
grant select on public.user_engagement_summary to authenticated;
