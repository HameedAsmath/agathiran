-- =====================================================================
-- Agathiran Trust — 0400 Assistance requests
--
-- A request is entered ONCE (title, place, person, rules…) and has one or
-- more request_dates. Each date carries only what differs (subject, language,
-- times, volunteers needed). Interests and allocations are per date.
-- =====================================================================

create table public.requests (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  status              public.request_status not null default 'draft',
  category_id         smallint not null references public.assistance_categories (id) on delete restrict,

  -- Basic information
  title               text not null check (char_length(title) between 3 and 160),
  subject             text check (char_length(subject) <= 120),
  description         text check (char_length(description) <= 4000),
  content_language    text not null default 'en' check (content_language in ('en', 'ta', 'mixed')),
  writing_language    text references public.languages (code) on delete set null,
  volunteers_needed   smallint not null default 1 check (volunteers_needed between 1 and 200),

  -- Place
  district_id         smallint references public.districts (id) on delete set null,
  location_id         integer references public.supported_locations (id) on delete set null,
  city                text check (char_length(city) <= 120),
  area                text check (char_length(area) <= 120),
  place_name          text check (char_length(place_name) <= 200),
  full_address        text check (char_length(full_address) <= 500),
  maps_url            text check (maps_url ~* '^https://'),
  service_mode        text not null default 'in_person' check (service_mode in ('in_person', 'home', 'online', 'phone')),

  -- Default timing (each date may override)
  default_start_time  time,
  default_end_time    time,
  default_arrival_time time,
  default_gate_close_time time,
  time_notes          text check (char_length(time_notes) <= 500),

  -- Category-specific (shown only when relevant)
  class_course        text check (char_length(class_course) <= 120),
  exam_name           text check (char_length(exam_name) <= 160),
  exam_type           text check (char_length(exam_type) <= 80),
  exam_rules          text check (char_length(exam_rules) <= 1000),
  travel_from         text check (char_length(travel_from) <= 200),
  travel_to           text check (char_length(travel_to) <= 200),
  travel_mode         text check (char_length(travel_mode) <= 120),
  pages_or_material   text check (char_length(pages_or_material) <= 300),

  -- Volunteer-facing notes
  what_to_bring       text check (char_length(what_to_bring) <= 500),
  public_note         text check (char_length(public_note) <= 1000),
  special_instructions text check (char_length(special_instructions) <= 1000),

  urgency             public.urgency_level not null default 'normal',
  trusted_only        boolean not null default false,  -- only verified / trusted volunteers may be allocated
  preferred_gender    text check (preferred_gender in ('female', 'male', 'any')) default 'any',
  is_recurring        boolean not null default false,
  recurrence_rule     text check (char_length(recurrence_rule) <= 200),  -- RFC 5545 RRULE subset

  -- Provenance
  created_via         text not null default 'manual' check (created_via in ('manual', 'voice', 'whatsapp_text', 'document', 'duplicate')),
  duplicated_from     uuid references public.requests (id) on delete set null,

  -- Lifecycle
  published_at        timestamptz,
  published_by        uuid references public.profiles (id) on delete set null,
  closed_at           timestamptz,
  closed_by           uuid references public.profiles (id) on delete set null,
  archived_at         timestamptz,
  first_date          date,   -- denormalised from request_dates for fast filtering/sorting
  last_date           date,

  created_by          uuid references public.profiles (id) on delete set null,
  updated_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  deleted_at          timestamptz
);

create index requests_status_idx on public.requests (status) where deleted_at is null;
create index requests_public_idx on public.requests (first_date) where status = 'published' and deleted_at is null;
create index requests_district_idx on public.requests (district_id, status);
create index requests_category_idx on public.requests (category_id, status);
create index requests_dates_idx on public.requests (first_date, last_date);
create index requests_title_trgm_idx on public.requests using gin (title extensions.gin_trgm_ops);

create trigger requests_updated_at before update on public.requests
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- PRIVATE details about the person being helped. Separate table so that
-- volunteers can never read it through the requests table.
-- ---------------------------------------------------------------------
create table public.request_private_details (
  request_id            uuid primary key references public.requests (id) on delete cascade,
  beneficiary_name      text check (char_length(beneficiary_name) <= 120),
  beneficiary_gender    text check (beneficiary_gender in ('female', 'male', 'other')),
  disability_notes      text check (char_length(disability_notes) <= 1000),
  contact_name          text check (char_length(contact_name) <= 120),
  contact_phone         text check (contact_phone ~ '^\+?[0-9]{10,13}$'),
  contact_relationship  text check (char_length(contact_relationship) <= 60),
  internal_notes        text check (char_length(internal_notes) <= 2000),
  share_contact_with_allocated boolean not null default true,  -- allocated volunteers see contact
  source_text           text check (char_length(source_text) <= 8000),  -- original WhatsApp text, if any
  updated_by            uuid references public.profiles (id) on delete set null,
  updated_at            timestamptz not null default now()
);

create trigger request_private_details_updated_at before update on public.request_private_details
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- request_dates — one row per day of help. Only differing fields.
-- ---------------------------------------------------------------------
create table public.request_dates (
  id                 uuid primary key default gen_random_uuid(),
  request_id         uuid not null references public.requests (id) on delete cascade,
  on_date            date not null,
  start_time         time,
  end_time           time,
  arrival_time       time,
  gate_close_time    time,
  subject            text check (char_length(subject) <= 120),
  writing_language   text references public.languages (code) on delete set null,
  volunteers_needed  smallint check (volunteers_needed between 1 and 200),  -- null → request default
  note               text check (char_length(note) <= 500),
  status             public.request_date_status not null default 'scheduled',
  sort_order         smallint not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (end_time is null or start_time is null or end_time > start_time)
);

create index request_dates_request_idx on public.request_dates (request_id, on_date);
create index request_dates_date_idx on public.request_dates (on_date) where status = 'scheduled';

create trigger request_dates_updated_at before update on public.request_dates
  for each row execute function public.set_updated_at();

-- Keep requests.first_date / last_date in sync.
create or replace function public.sync_request_date_range()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request uuid := coalesce(new.request_id, old.request_id);
begin
  update public.requests r
     set first_date = d.min_date, last_date = d.max_date
    from (
      select min(on_date) as min_date, max(on_date) as max_date
      from public.request_dates
      where request_id = v_request and status <> 'cancelled'
    ) d
   where r.id = v_request;
  return null;
end;
$$;

create trigger request_dates_sync_range
  after insert or update of on_date, status or delete on public.request_dates
  for each row execute function public.sync_request_date_range();

-- ---------------------------------------------------------------------
-- Structured requirements (e.g. "female", "knows Tamil", "verified only").
-- ---------------------------------------------------------------------
create table public.request_requirements (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.requests (id) on delete cascade,
  kind         text not null check (kind in ('gender', 'language', 'education', 'subject', 'verified', 'tag', 'other')),
  value        text not null check (char_length(value) <= 120),
  is_mandatory boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (request_id, kind, value)
);

-- ---------------------------------------------------------------------
-- Interests: a volunteer offers to help with a request, on chosen dates.
-- ---------------------------------------------------------------------
create table public.request_interests (
  id             uuid primary key default gen_random_uuid(),
  request_id     uuid not null references public.requests (id) on delete cascade,
  volunteer_id   uuid not null references public.profiles (id) on delete cascade,
  status         public.interest_status not null default 'interested',
  message        text check (char_length(message) <= 500),
  acknowledged_reminder boolean not null default false,  -- saw the "please be sure you're available" note
  withdrawn_at   timestamptz,
  withdraw_reason text check (char_length(withdraw_reason) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (request_id, volunteer_id)   -- prevents duplicate interest
);

create index request_interests_volunteer_idx on public.request_interests (volunteer_id, status);
create index request_interests_request_idx on public.request_interests (request_id, status);

create trigger request_interests_updated_at before update on public.request_interests
  for each row execute function public.set_updated_at();

create table public.request_interest_dates (
  interest_id     uuid not null references public.request_interests (id) on delete cascade,
  request_date_id uuid not null references public.request_dates (id) on delete cascade,
  created_at      timestamptz not null default now(),
  primary key (interest_id, request_date_id)
);
create index request_interest_dates_date_idx on public.request_interest_dates (request_date_id);

-- ---------------------------------------------------------------------
-- Allocations: volunteer ↔ specific date. Unique active allocation per
-- volunteer per date; over-allocation prevented in allocate RPC (row lock).
-- ---------------------------------------------------------------------
create table public.request_allocations (
  id               uuid primary key default gen_random_uuid(),
  request_id       uuid not null references public.requests (id) on delete cascade,
  request_date_id  uuid not null references public.request_dates (id) on delete cascade,
  volunteer_id     uuid not null references public.profiles (id) on delete restrict,
  interest_id      uuid references public.request_interests (id) on delete set null,
  status           public.allocation_status not null default 'proposed',
  is_backup        boolean not null default false,
  allocated_by     uuid references public.profiles (id) on delete set null,
  allocated_at     timestamptz not null default now(),
  responded_at     timestamptz,
  decline_reason   text check (char_length(decline_reason) <= 500),
  hours_contributed numeric(4,1) check (hours_contributed between 0 and 24),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- A volunteer can hold only ONE live allocation for a given date.
create unique index request_allocations_live_unique on public.request_allocations (request_date_id, volunteer_id)
  where status in ('proposed', 'accepted', 'withdrawal_requested', 'completed');
create index request_allocations_volunteer_idx on public.request_allocations (volunteer_id, status);
create index request_allocations_request_idx on public.request_allocations (request_id, status);
create index request_allocations_date_idx on public.request_allocations (request_date_id, status);

create trigger request_allocations_updated_at before update on public.request_allocations
  for each row execute function public.set_updated_at();

-- Immutable history of every allocation state change.
create table public.allocation_history (
  id             bigint generated always as identity primary key,
  allocation_id  uuid not null references public.request_allocations (id) on delete cascade,
  from_status    public.allocation_status,
  to_status      public.allocation_status not null,
  changed_by     uuid references public.profiles (id) on delete set null,
  note           text,
  created_at     timestamptz not null default now()
);
create index allocation_history_alloc_idx on public.allocation_history (allocation_id, created_at);

create or replace function public.log_allocation_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.allocation_history (allocation_id, from_status, to_status, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid());
  end if;
  return null;
end;
$$;

create trigger request_allocations_history
  after insert or update of status on public.request_allocations
  for each row execute function public.log_allocation_change();

-- ---------------------------------------------------------------------
-- Withdrawals after allocation (never deleted).
-- ---------------------------------------------------------------------
create table public.allocation_withdrawals (
  id               uuid primary key default gen_random_uuid(),
  allocation_id    uuid not null references public.request_allocations (id) on delete cascade,
  volunteer_id     uuid not null references public.profiles (id) on delete restrict,
  reason           text check (char_length(reason) <= 500),
  requested_at     timestamptz not null default now(),
  hours_before_event numeric(7,1),
  is_late          boolean not null default false,   -- triggers urgent alert
  decided_by       uuid references public.profiles (id) on delete set null,
  decided_at       timestamptz,
  decision         text check (decision in ('approved', 'declined')),
  decision_note    text check (char_length(decision_note) <= 500)
);
create index allocation_withdrawals_open_idx on public.allocation_withdrawals (requested_at) where decided_at is null;
create index allocation_withdrawals_volunteer_idx on public.allocation_withdrawals (volunteer_id);

-- ---------------------------------------------------------------------
-- Volunteers arranged outside the platform. Not counted as allocations.
-- ---------------------------------------------------------------------
create table public.external_assignments (
  id               uuid primary key default gen_random_uuid(),
  request_id       uuid not null references public.requests (id) on delete cascade,
  request_date_id  uuid not null references public.request_dates (id) on delete cascade,
  person_name      text not null check (char_length(person_name) between 2 and 120),
  person_phone     text check (person_phone ~ '^\+?[0-9]{10,13}$'),
  assigned_on      date not null default current_date,
  notes            text check (char_length(notes) <= 500),
  recorded_by      uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  cancelled_at     timestamptz
);
create index external_assignments_date_idx on public.external_assignments (request_date_id) where cancelled_at is null;
create index external_assignments_request_idx on public.external_assignments (request_id);

-- ---------------------------------------------------------------------
-- Completion confirmation by an admin after the scheduled dates pass.
-- ---------------------------------------------------------------------
create table public.request_completion_records (
  id              uuid primary key default gen_random_uuid(),
  request_id      uuid not null references public.requests (id) on delete cascade,
  request_date_id uuid references public.request_dates (id) on delete cascade,  -- null = whole request
  outcome         text not null check (outcome in ('completed', 'not_completed')),
  reason          text check (char_length(reason) <= 1000),
  people_helped   smallint check (people_helped between 0 and 1000),
  confirmed_by    uuid references public.profiles (id) on delete set null,
  confirmed_at    timestamptz not null default now()
);
create index request_completion_records_request_idx on public.request_completion_records (request_id);

-- Request lifecycle history.
create table public.request_status_history (
  id          bigint generated always as identity primary key,
  request_id  uuid not null references public.requests (id) on delete cascade,
  from_status public.request_status,
  to_status   public.request_status not null,
  changed_by  uuid references public.profiles (id) on delete set null,
  note        text,
  created_at  timestamptz not null default now()
);
create index request_status_history_request_idx on public.request_status_history (request_id, created_at);

create or replace function public.log_request_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.request_status_history (request_id, from_status, to_status, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid());
  end if;
  return null;
end;
$$;

create trigger requests_status_history
  after insert or update of status on public.requests
  for each row execute function public.log_request_status_change();

-- Share events (we can only know a share was initiated, not that it was viewed).
create table public.request_share_events (
  id          bigint generated always as identity primary key,
  request_id  uuid not null references public.requests (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete set null,
  channel     text not null check (channel in ('native', 'whatsapp', 'copy_link', 'poster_download', 'qr')),
  created_at  timestamptz not null default now()
);
create index request_share_events_request_idx on public.request_share_events (request_id);

-- =====================================================================
-- Derived fill state per date & request (open / partial / full)
-- =====================================================================
create or replace view public.request_date_fill
with (security_invoker = true) as
select
  d.id                                   as request_date_id,
  d.request_id,
  d.on_date,
  coalesce(d.volunteers_needed, r.volunteers_needed) as needed,
  (select count(*) from public.request_allocations a
    where a.request_date_id = d.id and a.status in ('proposed', 'accepted', 'completed') and not a.is_backup)::int as allocated,
  (select count(*) from public.external_assignments e
    where e.request_date_id = d.id and e.cancelled_at is null)::int as external,
  (select count(*) from public.request_interest_dates i
    join public.request_interests ri on ri.id = i.interest_id
    where i.request_date_id = d.id and ri.status in ('interested', 'allocated'))::int as interested
from public.request_dates d
join public.requests r on r.id = d.request_id
where d.status <> 'cancelled';
