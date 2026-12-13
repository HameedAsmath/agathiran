-- =====================================================================
-- Agathiran Trust — 0500 Communication, notifications, engagement,
-- posters, alerts and audit logs.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Request comments (+ replies, mentions)
-- ---------------------------------------------------------------------
create table public.request_comments (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references public.requests (id) on delete cascade,
  author_id   uuid not null references public.profiles (id) on delete cascade,
  parent_id   uuid references public.request_comments (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  is_pinned   boolean not null default false,
  edited_at   timestamptz,
  created_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  deleted_by  uuid references public.profiles (id) on delete set null
);
create index request_comments_request_idx on public.request_comments (request_id, created_at);
create index request_comments_author_idx on public.request_comments (author_id);

create table public.comment_mentions (
  comment_id         uuid not null references public.request_comments (id) on delete cascade,
  mentioned_user_id  uuid not null references public.profiles (id) on delete cascade,
  created_at         timestamptz not null default now(),
  primary key (comment_id, mentioned_user_id)
);
create index comment_mentions_user_idx on public.comment_mentions (mentioned_user_id);

-- ---------------------------------------------------------------------
-- Direct messaging
-- ---------------------------------------------------------------------
create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  kind            public.conversation_kind not null default 'direct',
  request_id      uuid references public.requests (id) on delete set null,
  title           text check (char_length(title) <= 160),
  created_by      uuid references public.profiles (id) on delete set null,
  last_message_at timestamptz,
  created_at      timestamptz not null default now()
);
create index conversations_last_idx on public.conversations (last_message_at desc nulls last);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  role            text not null default 'member' check (role in ('member', 'staff')),
  last_read_at    timestamptz,
  muted           boolean not null default false,
  joined_at       timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid references public.profiles (id) on delete set null,
  body            text not null check (char_length(body) between 1 and 4000),
  announcement_id uuid,  -- set when delivered as part of a bulk announcement (FK added below)
  edited_at       timestamptz,
  created_at      timestamptz not null default now(),
  deleted_at      timestamptz
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);

create or replace function public.bump_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return null;
end;
$$;

create trigger messages_bump_conversation after insert on public.messages
  for each row execute function public.bump_conversation();

create or replace function public.is_conversation_member(conv uuid, uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.conversation_members m where m.conversation_id = conv and m.user_id = uid);
$$;

-- ---------------------------------------------------------------------
-- Bulk / targeted announcements
-- ---------------------------------------------------------------------
create table public.admin_announcements (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (char_length(title) between 3 and 160),
  body            text not null check (char_length(body) between 1 and 4000),
  audience_filter jsonb not null default '{}'::jsonb,     -- saved filter definition (validated by Zod in app)
  channels        public.notification_channel[] not null default '{in_app}',
  recipient_count integer not null default 0,
  status          text not null default 'draft' check (status in ('draft', 'sending', 'sent', 'failed', 'cancelled')),
  idempotency_key text not null unique,                   -- guards against accidental double sends
  request_id      uuid references public.requests (id) on delete set null,
  created_by      uuid references public.profiles (id) on delete set null,
  sent_at         timestamptz,
  created_at      timestamptz not null default now()
);

alter table public.messages
  add constraint messages_announcement_fk foreign key (announcement_id)
  references public.admin_announcements (id) on delete set null;

create table public.announcement_recipients (
  announcement_id uuid not null references public.admin_announcements (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  created_at      timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

-- ---------------------------------------------------------------------
-- Notifications (in-app inbox) + per-user preferences + push subscriptions
-- ---------------------------------------------------------------------
create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  type         text not null check (type in (
                  'new_request_nearby', 'allocation', 'allocation_cancelled', 'interest_confirmed',
                  'not_selected', 'volunteer_withdrawal', 'mention', 'comment_reply', 'direct_message',
                  'announcement', 'urgent_request', 'assignment_reminder', 'completion_update',
                  'account_approved', 'system')),
  title        text not null check (char_length(title) <= 200),
  body         text check (char_length(body) <= 1000),
  link_path    text check (link_path ~ '^/[A-Za-z0-9/_\-?=&#.%]*$'),  -- internal deep link only
  request_id   uuid references public.requests (id) on delete set null,
  actor_id     uuid references public.profiles (id) on delete set null,
  dedupe_key   text,      -- e.g. "new_request:<request_id>" — prevents duplicate notifications
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
create unique index notifications_dedupe_idx on public.notifications (user_id, dedupe_key) where dedupe_key is not null;

create table public.notification_preferences (
  user_id            uuid primary key references public.profiles (id) on delete cascade,
  email_enabled      boolean not null default true,
  push_enabled       boolean not null default true,
  new_requests       boolean not null default true,
  urgent_requests    boolean not null default true,
  mentions           boolean not null default true,
  direct_messages    boolean not null default true,
  announcements      boolean not null default true,
  reminders          boolean not null default true,
  quiet_hours_start  time,
  quiet_hours_end    time,
  updated_at         timestamptz not null default now()
);

create trigger notification_preferences_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();

create table public.push_subscriptions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  endpoint      text not null unique check (endpoint ~* '^https://'),
  p256dh        text not null,
  auth_secret   text not null,
  user_agent    text check (char_length(user_agent) <= 400),
  platform      text check (platform in ('ios', 'android', 'desktop', 'other')),
  failure_count smallint not null default 0,
  last_success_at timestamptz,
  created_at    timestamptz not null default now(),
  revoked_at    timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id) where revoked_at is null;

-- Delivery log for every email / push attempt (status updated by provider webhooks).
create table public.email_delivery_logs (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid references public.profiles (id) on delete set null,
  to_email           extensions.citext not null,
  template           text not null,
  subject            text not null,
  provider           text not null,
  provider_message_id text,
  status             public.delivery_status not null default 'queued',
  error              text,
  notification_id    uuid references public.notifications (id) on delete set null,
  announcement_id    uuid references public.admin_announcements (id) on delete set null,
  attempts           smallint not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index email_delivery_logs_status_idx on public.email_delivery_logs (status, created_at desc);
create index email_delivery_logs_provider_idx on public.email_delivery_logs (provider, provider_message_id);

create trigger email_delivery_logs_updated_at before update on public.email_delivery_logs
  for each row execute function public.set_updated_at();

create table public.push_delivery_logs (
  id              bigint generated always as identity primary key,
  subscription_id uuid references public.push_subscriptions (id) on delete set null,
  notification_id uuid references public.notifications (id) on delete set null,
  status          public.delivery_status not null,
  http_status     smallint,
  error           text,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Activity & engagement
-- ---------------------------------------------------------------------
create table public.user_login_sessions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  auth_session_id uuid,             -- Supabase auth session id (for revocation)
  started_at     timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  ended_at       timestamptz,
  user_agent     text check (char_length(user_agent) <= 400),
  is_pwa         boolean not null default false
);
create index user_login_sessions_user_idx on public.user_login_sessions (user_id, started_at desc);
create unique index user_login_sessions_auth_idx on public.user_login_sessions (auth_session_id) where auth_session_id is not null;

create table public.user_activity_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  event_type  text not null check (event_type in (
                'request_viewed', 'request_opened', 'interest_submitted', 'interest_withdrawn',
                'allocation_accepted', 'allocation_declined', 'comment_posted', 'message_sent',
                'profile_updated', 'request_shared', 'assignment_completed', 'onboarding_completed')),
  request_id  uuid references public.requests (id) on delete set null,
  meta        jsonb not null default '{}'::jsonb check (pg_column_size(meta) < 2048),
  created_at  timestamptz not null default now()
);
create index user_activity_events_user_idx on public.user_activity_events (user_id, created_at desc);
create index user_activity_events_type_idx on public.user_activity_events (event_type, created_at desc);

-- Meaningful activity (excludes passive views) — used for engagement classification.
create or replace view public.user_engagement_summary
with (security_invoker = true) as
select
  p.id as user_id,
  p.last_login_at,
  p.last_seen_at,
  p.login_count,
  (select max(e.created_at) from public.user_activity_events e
    where e.user_id = p.id and e.event_type not in ('request_viewed', 'request_opened')) as last_meaningful_at,
  (select max(i.created_at) from public.request_interests i where i.volunteer_id = p.id) as last_interest_at,
  (select count(*) from public.request_interests i where i.volunteer_id = p.id)::int as interests_total,
  (select count(*) from public.request_allocations a where a.volunteer_id = p.id and a.status in ('accepted', 'completed'))::int as allocations_accepted,
  (select count(*) from public.request_allocations a where a.volunteer_id = p.id and a.status = 'completed')::int as assignments_completed,
  (select count(*) from public.allocation_withdrawals w where w.volunteer_id = p.id)::int as withdrawals_total
from public.profiles p;

-- ---------------------------------------------------------------------
-- Suspicious-user flags: private, never changes status or eligibility.
-- ---------------------------------------------------------------------
create table public.suspicious_user_flags (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  reason           text not null check (char_length(reason) between 3 and 200),
  internal_message text check (char_length(internal_message) <= 2000),
  status           public.flag_status not null default 'open',
  flagged_by       uuid references public.profiles (id) on delete set null,
  flagged_at       timestamptz not null default now(),
  resolved_by      uuid references public.profiles (id) on delete set null,
  resolved_at      timestamptz,
  resolution_note  text check (char_length(resolution_note) <= 1000)
);
create index suspicious_user_flags_user_idx on public.suspicious_user_flags (user_id);
create index suspicious_user_flags_open_idx on public.suspicious_user_flags (flagged_at desc) where status in ('open', 'under_review');

-- ---------------------------------------------------------------------
-- Admin alerts (deduplicated by dedupe_key while open)
-- ---------------------------------------------------------------------
create table public.admin_alerts (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in (
                  'request_needs_volunteers', 'request_low_interest', 'late_withdrawal', 'withdrawal_request',
                  'awaiting_completion', 'inactive_users', 'email_failure', 'push_failure', 'pending_approvals')),
  severity      public.alert_severity not null default 'info',
  title         text not null check (char_length(title) <= 200),
  body          text check (char_length(body) <= 1000),
  request_id    uuid references public.requests (id) on delete cascade,
  user_id       uuid references public.profiles (id) on delete cascade,
  district_id   smallint references public.districts (id) on delete set null,
  dedupe_key    text not null,
  resolved_at   timestamptz,
  resolved_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index admin_alerts_open_dedupe on public.admin_alerts (dedupe_key) where resolved_at is null;
create index admin_alerts_open_idx on public.admin_alerts (severity, created_at desc) where resolved_at is null;

create trigger admin_alerts_updated_at before update on public.admin_alerts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Posters
-- ---------------------------------------------------------------------
create table public.poster_templates (
  id           uuid primary key default gen_random_uuid(),
  key          text not null unique check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
  name         text not null,
  layout       text not null check (layout in ('classic', 'bold', 'minimal', 'card')),
  config       jsonb not null default '{}'::jsonb,   -- colours, typography, visible fields (validated by Zod)
  is_default   boolean not null default false,
  is_active    boolean not null default true,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index poster_templates_one_default on public.poster_templates (is_default) where is_default;
create trigger poster_templates_updated_at before update on public.poster_templates
  for each row execute function public.set_updated_at();

create table public.generated_posters (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.requests (id) on delete cascade,
  template_id  uuid references public.poster_templates (id) on delete set null,
  locale       text not null check (locale in ('en', 'ta', 'both')),
  format       text not null check (format in ('square', 'story', 'a4')),
  overrides    jsonb not null default '{}'::jsonb,
  storage_path text,     -- optional saved PNG (R2 public bucket)
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create index generated_posters_request_idx on public.generated_posters (request_id);

-- ---------------------------------------------------------------------
-- Audit log — append-only.
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid references public.profiles (id) on delete set null,
  action       text not null check (char_length(action) <= 80),
  entity_type  text not null check (char_length(entity_type) <= 60),
  entity_id    text,
  summary      text check (char_length(summary) <= 500),
  before_data  jsonb,
  after_data   jsonb,
  ip_address   inet,
  user_agent   text check (char_length(user_agent) <= 400),
  created_at   timestamptz not null default now()
);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- Prevent tampering: no UPDATE / DELETE, ever (except by postgres for retention jobs).
create or replace function public.audit_logs_immutable()
returns trigger
language plpgsql
as $$
begin
  if current_user not in ('postgres', 'supabase_admin') then
    raise exception 'Audit logs are append-only' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger audit_logs_no_update before update or delete on public.audit_logs
  for each row execute function public.audit_logs_immutable();

-- Generic audit trigger for sensitive tables.
create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id',
             (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'user_id'),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end;
$$;

create trigger audit_roles after insert or update or delete on public.roles
  for each row execute function public.audit_row_change();
create trigger audit_role_permissions after insert or update or delete on public.role_permissions
  for each row execute function public.audit_row_change();
create trigger audit_user_roles after insert or update or delete on public.user_roles
  for each row execute function public.audit_row_change();
create trigger audit_user_permissions after insert or update or delete on public.user_permissions
  for each row execute function public.audit_row_change();
create trigger audit_suspicious_flags after insert or update or delete on public.suspicious_user_flags
  for each row execute function public.audit_row_change();
create trigger audit_app_settings after insert or update or delete on public.app_settings
  for each row execute function public.audit_row_change();
create trigger audit_external_assignments after insert or update or delete on public.external_assignments
  for each row execute function public.audit_row_change();
create trigger audit_completion_records after insert or update or delete on public.request_completion_records
  for each row execute function public.audit_row_change();

-- Status changes on profiles are recorded in user_status_history.
create or replace function public.log_profile_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.account_status is distinct from old.account_status then
    insert into public.user_status_history (user_id, from_status, to_status, changed_by)
    values (new.id, old.account_status, new.account_status, auth.uid());
  end if;
  return null;
end;
$$;

create trigger profiles_status_history after update of account_status on public.profiles
  for each row execute function public.log_profile_status_change();
