-- =====================================================================
-- Agathiran Trust — 0300 Reference data & volunteer profiles
-- =====================================================================

-- ---------------------------------------------------------------------
-- supported_locations: towns/areas inside districts where help is arranged.
-- ---------------------------------------------------------------------
create table public.supported_locations (
  id           integer generated always as identity primary key,
  district_id  smallint not null references public.districts (id) on delete restrict,
  name_en      text not null,
  name_ta      text not null,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (district_id, name_en)
);

create index supported_locations_district_idx on public.supported_locations (district_id);

-- ---------------------------------------------------------------------
-- assistance_categories — configurable by Super Admin.
-- `form_schema` lists which optional request fields the category shows
-- (e.g. exam fields for scribes, journey fields for travel escorts).
-- ---------------------------------------------------------------------
create table public.assistance_categories (
  id           smallint generated always as identity primary key,
  key          text not null unique check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
  name_en      text not null,
  name_ta      text not null,
  description_en text,
  description_ta text,
  icon         text not null default 'hand-heart',
  form_fields  text[] not null default '{}',
  default_bring_en text,
  default_bring_ta text,
  sort_order   smallint not null default 100,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger assistance_categories_updated_at before update on public.assistance_categories
  for each row execute function public.set_updated_at();

create table public.languages (
  code      text primary key check (code ~ '^[a-z]{2,3}(-[a-z]+)?$'),
  name_en   text not null,
  name_ta   text not null,
  sort_order smallint not null default 100,
  is_active boolean not null default true
);

-- ---------------------------------------------------------------------
-- Tags (labels for users). Tags NEVER grant permissions.
-- ---------------------------------------------------------------------
create table public.tags (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  color       text not null default 'teal' check (color ~ '^[a-z]{3,12}$'),
  description text,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create unique index tags_name_unique on public.tags (lower(name)) where deleted_at is null;
create trigger tags_updated_at before update on public.tags
  for each row execute function public.set_updated_at();

create table public.user_tag_assignments (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  tag_id      uuid not null references public.tags (id) on delete cascade,
  assigned_by uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (user_id, tag_id)
);

create index user_tag_assignments_tag_idx on public.user_tag_assignments (tag_id);

-- ---------------------------------------------------------------------
-- App settings (key/value, typed via JSON). Thresholds, contact numbers, etc.
-- ---------------------------------------------------------------------
create table public.app_settings (
  key         text primary key check (key ~ '^[a-z][a-z0-9_.]{1,60}$'),
  value       jsonb not null,
  description text,
  is_public   boolean not null default false,  -- readable by anonymous visitors
  updated_by  uuid references public.profiles (id) on delete set null,
  updated_at  timestamptz not null default now()
);

create trigger app_settings_updated_at before update on public.app_settings
  for each row execute function public.set_updated_at();

-- =====================================================================
-- Volunteer profiles. PRIVATE contact & verification details.
-- Visible to the volunteer and to staff with volunteers.view_contact.
-- =====================================================================
create table public.volunteer_profiles (
  user_id               uuid primary key references public.profiles (id) on delete cascade,
  phone                 text check (phone ~ '^\+?[0-9]{10,13}$'),
  whatsapp_same_as_phone boolean not null default true,
  whatsapp              text check (whatsapp ~ '^\+?[0-9]{10,13}$'),
  area                  text check (char_length(area) <= 120),
  home_location_id      integer references public.supported_locations (id) on delete set null,
  district_id           smallint references public.districts (id) on delete set null,
  state                 text not null default 'Tamil Nadu',
  gender                text check (gender in ('female', 'male', 'other', 'prefer_not')),
  date_of_birth         date,
  highest_education     text check (char_length(highest_education) <= 120),
  subjects              text[] not null default '{}',
  available_weekdays    smallint[] not null default '{}'
                          check (available_weekdays <@ array[0,1,2,3,4,5,6]::smallint[]),
  available_any_day     boolean not null default false,
  can_help_anything     boolean not null default false,
  emergency_contact_name  text check (char_length(emergency_contact_name) <= 120),
  emergency_contact_phone text check (emergency_contact_phone ~ '^\+?[0-9]{10,13}$'),
  bio                   text check (char_length(bio) <= 600),
  verification_status   public.verification_status not null default 'unverified',
  verified_at           timestamptz,
  verified_by           uuid references public.profiles (id) on delete set null,
  -- Privacy-aware public profile: what other volunteers may see.
  show_photo_publicly   boolean not null default true,
  show_area_publicly    boolean not null default false,
  joined_by_voice       boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index volunteer_profiles_district_idx on public.volunteer_profiles (district_id);
create index volunteer_profiles_verification_idx on public.volunteer_profiles (verification_status);
create unique index volunteer_profiles_phone_key on public.volunteer_profiles (phone) where phone is not null;

create trigger volunteer_profiles_updated_at before update on public.volunteer_profiles
  for each row execute function public.set_updated_at();

-- Verification fields may only be changed by verification staff.
create or replace function public.guard_volunteer_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() is null or auth.role() = 'service_role' then
    return new;
  end if;
  if (new.verification_status is distinct from old.verification_status
      or new.verified_at is distinct from old.verified_at
      or new.verified_by is distinct from old.verified_by)
     and not public.has_permission('documents.verify') then
    -- A volunteer may move themselves from unverified → pending by uploading a document.
    if not (new.user_id = auth.uid() and old.verification_status in ('unverified', 'rejected_document')
            and new.verification_status = 'pending'
            and new.verified_at is not distinct from old.verified_at
            and new.verified_by is not distinct from old.verified_by) then
      raise exception 'Only verification staff can change verification status' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger volunteer_profiles_guard before update on public.volunteer_profiles
  for each row execute function public.guard_volunteer_verification();

-- Where the volunteer can provide support (many locations).
create table public.volunteer_locations (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  location_id integer not null references public.supported_locations (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, location_id)
);
create index volunteer_locations_location_idx on public.volunteer_locations (location_id);

-- Whole-district preference ("anywhere in Madurai district").
create table public.volunteer_districts (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  district_id smallint not null references public.districts (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, district_id)
);
create index volunteer_districts_district_idx on public.volunteer_districts (district_id);

create table public.volunteer_categories (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  category_id smallint not null references public.assistance_categories (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, category_id)
);
create index volunteer_categories_category_idx on public.volunteer_categories (category_id);

create table public.volunteer_languages (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  language_code text not null references public.languages (code) on delete cascade,
  can_write     boolean not null default true,
  created_at    timestamptz not null default now(),
  primary key (user_id, language_code)
);
create index volunteer_languages_lang_idx on public.volunteer_languages (language_code);

-- Specific dates a volunteer is / is not available (availability calendar).
create table public.volunteer_availability_dates (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  on_date    date not null,
  available  boolean not null,
  note       text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  unique (user_id, on_date)
);

-- ---------------------------------------------------------------------
-- uploaded_documents — PRIVATE storage objects (address proof etc).
-- Files live in the private `documents` bucket; this table holds metadata.
-- ---------------------------------------------------------------------
create table public.uploaded_documents (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references public.profiles (id) on delete cascade,
  kind            public.document_kind not null,
  storage_bucket  text not null default 'documents',
  storage_path    text not null unique,
  mime_type       text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  size_bytes      integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  original_name   text check (char_length(original_name) <= 200),
  review_status   public.verification_status not null default 'pending',
  reviewed_by     uuid references public.profiles (id) on delete set null,
  reviewed_at     timestamptz,
  review_note     text,
  retain_until    date,                      -- retention policy: purge after this date
  created_at      timestamptz not null default now(),
  deleted_at      timestamptz
);

create index uploaded_documents_owner_idx on public.uploaded_documents (owner_id);
create index uploaded_documents_review_idx on public.uploaded_documents (review_status) where deleted_at is null;

-- Every time staff open a private document we record it.
create table public.document_access_logs (
  id          bigint generated always as identity primary key,
  document_id uuid not null references public.uploaded_documents (id) on delete cascade,
  accessed_by uuid references public.profiles (id) on delete set null,
  action      text not null check (action in ('view', 'download', 'review', 'delete')),
  created_at  timestamptz not null default now()
);

create index document_access_logs_doc_idx on public.document_access_logs (document_id, created_at desc);

-- Onboarding progress so volunteers can save and continue later.
create table public.onboarding_drafts (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  step       smallint not null default 0,
  data       jsonb not null default '{}'::jsonb check (pg_column_size(data) < 32768),
  updated_at timestamptz not null default now()
);

create trigger onboarding_drafts_updated_at before update on public.onboarding_drafts
  for each row execute function public.set_updated_at();
