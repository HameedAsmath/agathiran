-- =====================================================================
-- Agathiran Trust — 0200 Identity & RBAC
-- profiles, roles, permissions, role_permissions, user_roles,
-- user_permissions, user_status_history + authorization helpers.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Reference: districts (needed for regional role scopes)
-- ---------------------------------------------------------------------
create table public.districts (
  id          smallint generated always as identity primary key,
  state       text not null default 'Tamil Nadu',
  name_en     text not null,
  name_ta     text not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (state, name_en)
);

-- ---------------------------------------------------------------------
-- profiles — one row per auth user. Public-ish identity; private contact
-- data lives in volunteer_profiles with stricter access.
-- ---------------------------------------------------------------------
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  full_name           text not null default '' check (char_length(full_name) <= 120),
  display_name        text check (char_length(display_name) <= 60),
  email               extensions.citext,
  avatar_path         text,
  preferred_locale    text not null default 'en' check (preferred_locale in ('en', 'ta')),
  account_status      public.account_status not null default 'pending',
  engagement_level    public.engagement_level not null default 'new',
  approved_at         timestamptz,
  approved_by         uuid references public.profiles (id) on delete set null,
  archived_at         timestamptz,
  archived_by         uuid references public.profiles (id) on delete set null,
  onboarding_step     smallint not null default 0,
  onboarding_done_at  timestamptz,
  privacy_accepted_at timestamptz,
  last_login_at       timestamptz,
  last_seen_at        timestamptz,
  login_count         integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index profiles_status_idx on public.profiles (account_status);
create index profiles_engagement_idx on public.profiles (engagement_level);
create index profiles_last_seen_idx on public.profiles (last_seen_at desc nulls last);
create index profiles_name_trgm_idx on public.profiles using gin (full_name extensions.gin_trgm_ops);
create unique index profiles_email_key on public.profiles (email) where email is not null;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Permissions catalogue (seeded; keys referenced in code & policies)
-- ---------------------------------------------------------------------
create table public.permissions (
  key          text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  module       text not null,
  label        text not null,
  description  text,
  is_sensitive boolean not null default false,   -- requires recent re-authentication
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Roles (system + custom)
-- ---------------------------------------------------------------------
create table public.roles (
  id           uuid primary key default gen_random_uuid(),
  key          text not null unique check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
  name         text not null,
  name_ta      text,
  description  text,
  is_system    boolean not null default false,  -- super_admin / admin / volunteer cannot be deleted
  is_staff     boolean not null default true,   -- staff roles get shorter sessions + admin area access
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create trigger roles_updated_at before update on public.roles
  for each row execute function public.set_updated_at();

create table public.role_permissions (
  role_id        uuid not null references public.roles (id) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  granted_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  primary key (role_id, permission_key)
);

create index role_permissions_perm_idx on public.role_permissions (permission_key);

-- user ↔ role. Optional district scope for regional coordinators.
create table public.user_roles (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  role_id            uuid not null references public.roles (id) on delete cascade,
  scope_district_id  smallint references public.districts (id) on delete cascade,
  assigned_by        uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now()
);

create unique index user_roles_unique on public.user_roles
  (user_id, role_id, coalesce(scope_district_id, 0));
create index user_roles_role_idx on public.user_roles (role_id);

-- Direct per-user permission grants (exceptions on top of roles).
create table public.user_permissions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  permission_key     text not null references public.permissions (key) on delete cascade,
  scope_district_id  smallint references public.districts (id) on delete cascade,
  granted_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now()
);

create unique index user_permissions_unique on public.user_permissions
  (user_id, permission_key, coalesce(scope_district_id, 0));

-- Account status audit trail.
create table public.user_status_history (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  from_status public.account_status,
  to_status   public.account_status not null,
  reason      text,
  changed_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index user_status_history_user_idx on public.user_status_history (user_id, created_at desc);

-- =====================================================================
-- Authorization helpers
-- All SECURITY DEFINER with an empty search_path so RLS policies can call
-- them without recursion and without search_path hijacking.
-- =====================================================================

create or replace function public.is_super_admin(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = uid
      and r.key = 'super_admin'
      and r.deleted_at is null
      and p.account_status = 'active'
  );
$$;

-- Does the user hold `perm` anywhere (any scope)? Super admins hold everything.
create or replace function public.has_permission(perm text, uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    uid is not null
    and exists (select 1 from public.profiles p where p.id = uid and p.account_status = 'active')
    and (
      public.is_super_admin(uid)
      or exists (
        select 1
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id and r.deleted_at is null
        join public.role_permissions rp on rp.role_id = r.id
        where ur.user_id = uid and rp.permission_key = perm
      )
      or exists (
        select 1 from public.user_permissions up
        where up.user_id = uid and up.permission_key = perm
      )
    );
$$;

-- Does the user hold `perm` for a specific district?
-- A grant with NULL scope applies to every district.
create or replace function public.has_permission_in(perm text, district smallint, uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    uid is not null
    and exists (select 1 from public.profiles p where p.id = uid and p.account_status = 'active')
    and (
      public.is_super_admin(uid)
      or exists (
        select 1
        from public.user_roles ur
        join public.roles r on r.id = ur.role_id and r.deleted_at is null
        join public.role_permissions rp on rp.role_id = r.id
        where ur.user_id = uid and rp.permission_key = perm
          and (ur.scope_district_id is null or ur.scope_district_id = district)
      )
      or exists (
        select 1 from public.user_permissions up
        where up.user_id = uid and up.permission_key = perm
          and (up.scope_district_id is null or up.scope_district_id = district)
      )
    );
$$;

create or replace function public.is_staff(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id and r.deleted_at is null
    join public.profiles p on p.id = ur.user_id and p.account_status = 'active'
    where ur.user_id = uid and r.is_staff
  );
$$;

create or replace function public.is_active_member(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.account_status = 'active');
$$;

-- Effective permission keys for the current user (used by the app for UI hints;
-- the server still re-checks with has_permission on every sensitive action).
create or replace function public.my_permissions()
returns table (permission_key text, scope_district_id smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.key, null::smallint
  from public.permissions p
  where public.is_super_admin(auth.uid())
  union
  select rp.permission_key, ur.scope_district_id
  from public.user_roles ur
  join public.roles r on r.id = ur.role_id and r.deleted_at is null
  join public.role_permissions rp on rp.role_id = r.id
  join public.profiles pr on pr.id = ur.user_id and pr.account_status = 'active'
  where ur.user_id = auth.uid()
  union
  select up.permission_key, up.scope_district_id
  from public.user_permissions up
  join public.profiles pr on pr.id = up.user_id and pr.account_status = 'active'
  where up.user_id = auth.uid();
$$;

-- =====================================================================
-- New auth user → profile (status pending; NO role is granted automatically)
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_locale text := coalesce(new.raw_user_meta_data ->> 'locale', 'en');
begin
  if v_locale not in ('en', 'ta') then
    v_locale := 'en';
  end if;

  insert into public.profiles (id, full_name, email, preferred_locale, privacy_accepted_at)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    new.email,
    v_locale,
    case when (new.raw_user_meta_data ->> 'privacy_accepted') = 'true' then now() end
  );

  insert into public.user_status_history (user_id, from_status, to_status, reason)
  values (new.id, null, 'pending', 'signup');

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync when a user changes their email.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- =====================================================================
-- Privilege-escalation guards
-- =====================================================================

-- Protected profile columns can only change through privileged RPCs
-- (which set a transaction-local flag) or by the service role.
create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- service_role / postgres (migrations, server jobs) are trusted.
  if auth.role() is null or auth.role() = 'service_role' then
    return new;
  end if;
  if current_setting('agathiran.privileged', true) = 'on' then
    return new;
  end if;

  if new.account_status is distinct from old.account_status
     or new.engagement_level is distinct from old.engagement_level
     or new.approved_at is distinct from old.approved_at
     or new.approved_by is distinct from old.approved_by
     or new.archived_at is distinct from old.archived_at
     or new.archived_by is distinct from old.archived_by
     or new.email is distinct from old.email
     or new.login_count is distinct from old.login_count
     or new.id is distinct from old.id then
    raise exception 'Protected profile fields can only be changed by an authorised administrator'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_columns();

-- Nobody may change their OWN roles or permissions; only super admins may change
-- staff role assignments; at least one active super admin must always remain.
create or replace function public.guard_user_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target uuid := coalesce(new.user_id, old.user_id);
  v_role_key text;
  v_role_staff boolean;
  v_remaining int;
begin
  if auth.role() is null or auth.role() = 'service_role' then
    return coalesce(new, old);
  end if;

  if v_target = auth.uid() then
    raise exception 'You cannot change your own roles' using errcode = '42501';
  end if;

  select r.key, r.is_staff into v_role_key, v_role_staff
  from public.roles r where r.id = coalesce(new.role_id, old.role_id);

  if (v_role_staff or v_role_key = 'super_admin') and not public.is_super_admin(auth.uid()) then
    raise exception 'Only a Super Admin can assign staff roles' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' and v_role_key = 'super_admin' then
    select count(*) into v_remaining
    from public.user_roles ur join public.roles r on r.id = ur.role_id
    where r.key = 'super_admin' and ur.id <> old.id;
    if v_remaining = 0 then
      raise exception 'At least one Super Admin must remain' using errcode = '42501';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger user_roles_guard before insert or update or delete on public.user_roles
  for each row execute function public.guard_user_roles();

create or replace function public.guard_user_permissions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() is null or auth.role() = 'service_role' then
    return coalesce(new, old);
  end if;
  if coalesce(new.user_id, old.user_id) = auth.uid() then
    raise exception 'You cannot change your own permissions' using errcode = '42501';
  end if;
  if not public.is_super_admin(auth.uid()) then
    raise exception 'Only a Super Admin can grant individual permissions' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger user_permissions_guard before insert or update or delete on public.user_permissions
  for each row execute function public.guard_user_permissions();

-- System roles cannot be deleted or renamed by key.
create or replace function public.guard_system_roles()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and old.is_system then
    raise exception 'System roles cannot be deleted' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.is_system and (new.key <> old.key or new.deleted_at is not null) then
    raise exception 'System roles cannot be renamed or removed' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger roles_guard before update or delete on public.roles
  for each row execute function public.guard_system_roles();

-- =====================================================================
-- Custom access token hook: adds small, non-authoritative claims to the JWT
-- so the proxy can apply shorter session rules to staff without a DB call.
-- Authorization decisions ALWAYS re-check the database.
-- =====================================================================
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (event ->> 'user_id')::uuid;
  v_claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  v_status text;
begin
  select account_status::text into v_status from public.profiles where id = v_uid;
  v_claims := jsonb_set(v_claims, '{app_status}', to_jsonb(coalesce(v_status, 'pending')));
  v_claims := jsonb_set(v_claims, '{app_staff}', to_jsonb(public.is_staff(v_uid)));
  return jsonb_set(event, '{claims}', v_claims);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
-- The hook runs as supabase_auth_admin and needs to read these tables.
grant select on public.profiles, public.user_roles, public.roles to supabase_auth_admin;
