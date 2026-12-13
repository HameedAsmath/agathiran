-- =====================================================================
-- Agathiran Trust — Phase 3: request authoring, publishing, discovery
-- =====================================================================

-- Creators may read back the private details of requests they created
-- (they typed them), even without requests.view_private.
create policy "creator reads own private details" on public.request_private_details for select to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id and r.created_by = auth.uid()));

-- ---------------------------------------------------------------------
-- Can the caller edit this request? (mirrors the RLS update policy)
-- ---------------------------------------------------------------------
create or replace function public.can_edit_request(p_request uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.requests r
    where r.id = p_request and r.deleted_at is null
      and (public.has_permission_in('requests.edit', r.district_id)
           or (r.created_by = auth.uid() and r.status = 'draft' and public.has_permission('requests.create')))
  );
$$;

-- ---------------------------------------------------------------------
-- Create or update a request with its dates, private details and
-- requirements in ONE transaction. Never changes status (drafts stay drafts).
-- Dates that already have interest/allocations are cancelled, never deleted.
-- Returns the request id.
-- ---------------------------------------------------------------------
create or replace function public.save_request(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_district smallint := nullif(p ->> 'district_id', '')::smallint;
  v_keep uuid[] := '{}';
  v_date jsonb;
  v_date_id uuid;
  v_order smallint := 0;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if v_id is null then
    if not public.has_permission_in('requests.create', v_district) then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    insert into public.requests (category_id, title, created_by, updated_by, created_via, duplicated_from)
    values ((p ->> 'category_id')::smallint, p ->> 'title', auth.uid(), auth.uid(),
            coalesce(nullif(p ->> 'created_via', ''), 'manual'), nullif(p ->> 'duplicated_from', '')::uuid)
    returning id into v_id;
  else
    if not public.can_edit_request(v_id) then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    -- Moving a request to another district requires edit rights there too.
    if v_district is not null and not public.has_permission_in('requests.edit', v_district)
       and not public.has_permission_in('requests.create', v_district) then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
  end if;

  update public.requests set
    category_id          = (p ->> 'category_id')::smallint,
    title                = p ->> 'title',
    subject              = nullif(trim(p ->> 'subject'), ''),
    description          = nullif(trim(p ->> 'description'), ''),
    content_language     = coalesce(nullif(p ->> 'content_language', ''), 'en'),
    writing_language     = nullif(p ->> 'writing_language', ''),
    volunteers_needed    = coalesce(nullif(p ->> 'volunteers_needed', '')::smallint, 1),
    district_id          = v_district,
    location_id          = nullif(p ->> 'location_id', '')::integer,
    city                 = nullif(trim(p ->> 'city'), ''),
    area                 = nullif(trim(p ->> 'area'), ''),
    place_name           = nullif(trim(p ->> 'place_name'), ''),
    full_address         = nullif(trim(p ->> 'full_address'), ''),
    maps_url             = nullif(trim(p ->> 'maps_url'), ''),
    service_mode         = coalesce(nullif(p ->> 'service_mode', ''), 'in_person'),
    default_start_time   = nullif(p ->> 'default_start_time', '')::time,
    default_end_time     = nullif(p ->> 'default_end_time', '')::time,
    default_arrival_time = nullif(p ->> 'default_arrival_time', '')::time,
    default_gate_close_time = nullif(p ->> 'default_gate_close_time', '')::time,
    time_notes           = nullif(trim(p ->> 'time_notes'), ''),
    class_course         = nullif(trim(p ->> 'class_course'), ''),
    exam_name            = nullif(trim(p ->> 'exam_name'), ''),
    exam_type            = nullif(trim(p ->> 'exam_type'), ''),
    exam_rules           = nullif(trim(p ->> 'exam_rules'), ''),
    travel_from          = nullif(trim(p ->> 'travel_from'), ''),
    travel_to            = nullif(trim(p ->> 'travel_to'), ''),
    travel_mode          = nullif(trim(p ->> 'travel_mode'), ''),
    pages_or_material    = nullif(trim(p ->> 'pages_or_material'), ''),
    what_to_bring        = nullif(trim(p ->> 'what_to_bring'), ''),
    public_note          = nullif(trim(p ->> 'public_note'), ''),
    special_instructions = nullif(trim(p ->> 'special_instructions'), ''),
    urgency              = coalesce(nullif(p ->> 'urgency', ''), 'normal')::public.urgency_level,
    trusted_only         = coalesce((p ->> 'trusted_only')::boolean, false),
    preferred_gender     = coalesce(nullif(p ->> 'preferred_gender', ''), 'any'),
    updated_by           = auth.uid()
  where id = v_id;

  -- Private details: only written by people allowed to see them (staff with
  -- requests.view_private, or the request's creator). Others never overwrite them.
  if public.has_permission('requests.view_private')
     or exists (select 1 from public.requests where id = v_id and created_by = auth.uid()) then
  insert into public.request_private_details as d (
    request_id, beneficiary_name, beneficiary_gender, disability_notes, contact_name, contact_phone,
    contact_relationship, internal_notes, share_contact_with_allocated, source_text, updated_by)
  values (
    v_id,
    nullif(trim(p -> 'private' ->> 'beneficiary_name'), ''),
    nullif(p -> 'private' ->> 'beneficiary_gender', ''),
    nullif(trim(p -> 'private' ->> 'disability_notes'), ''),
    nullif(trim(p -> 'private' ->> 'contact_name'), ''),
    nullif(p -> 'private' ->> 'contact_phone', ''),
    nullif(trim(p -> 'private' ->> 'contact_relationship'), ''),
    nullif(trim(p -> 'private' ->> 'internal_notes'), ''),
    coalesce((p -> 'private' ->> 'share_contact_with_allocated')::boolean, true),
    nullif(p -> 'private' ->> 'source_text', ''),
    auth.uid())
  on conflict (request_id) do update set
    beneficiary_name = excluded.beneficiary_name,
    beneficiary_gender = excluded.beneficiary_gender,
    disability_notes = excluded.disability_notes,
    contact_name = excluded.contact_name,
    contact_phone = excluded.contact_phone,
    contact_relationship = excluded.contact_relationship,
    internal_notes = excluded.internal_notes,
    share_contact_with_allocated = excluded.share_contact_with_allocated,
    source_text = coalesce(excluded.source_text, d.source_text),
    updated_by = auth.uid();
  end if;

  -- Dates: update existing (by id), insert new, remove the rest safely.
  for v_date in select * from jsonb_array_elements(coalesce(p -> 'dates', '[]'::jsonb))
  loop
    v_order := v_order + 1;
    v_date_id := nullif(v_date ->> 'id', '')::uuid;
    if v_date_id is not null and exists (select 1 from public.request_dates where id = v_date_id and request_id = v_id) then
      update public.request_dates set
        on_date = (v_date ->> 'on_date')::date,
        start_time = nullif(v_date ->> 'start_time', '')::time,
        end_time = nullif(v_date ->> 'end_time', '')::time,
        arrival_time = nullif(v_date ->> 'arrival_time', '')::time,
        gate_close_time = nullif(v_date ->> 'gate_close_time', '')::time,
        subject = nullif(trim(v_date ->> 'subject'), ''),
        writing_language = nullif(v_date ->> 'writing_language', ''),
        volunteers_needed = nullif(v_date ->> 'volunteers_needed', '')::smallint,
        note = nullif(trim(v_date ->> 'note'), ''),
        status = case when status = 'cancelled' then 'scheduled' else status end,
        sort_order = v_order
      where id = v_date_id;
    else
      insert into public.request_dates (request_id, on_date, start_time, end_time, arrival_time, gate_close_time,
                                        subject, writing_language, volunteers_needed, note, sort_order)
      values (v_id, (v_date ->> 'on_date')::date,
              nullif(v_date ->> 'start_time', '')::time, nullif(v_date ->> 'end_time', '')::time,
              nullif(v_date ->> 'arrival_time', '')::time, nullif(v_date ->> 'gate_close_time', '')::time,
              nullif(trim(v_date ->> 'subject'), ''), nullif(v_date ->> 'writing_language', ''),
              nullif(v_date ->> 'volunteers_needed', '')::smallint, nullif(trim(v_date ->> 'note'), ''), v_order)
      returning id into v_date_id;
    end if;
    v_keep := v_keep || v_date_id;
  end loop;

  -- Removed dates: delete if untouched, otherwise cancel (history is kept).
  update public.request_dates rd set status = 'cancelled'
   where rd.request_id = v_id and rd.id <> all (v_keep)
     and (exists (select 1 from public.request_interest_dates i where i.request_date_id = rd.id)
          or exists (select 1 from public.request_allocations a where a.request_date_id = rd.id)
          or exists (select 1 from public.external_assignments e where e.request_date_id = rd.id));
  delete from public.request_dates rd
   where rd.request_id = v_id and rd.id <> all (v_keep) and rd.status <> 'cancelled';

  -- Structured requirements.
  delete from public.request_requirements where request_id = v_id;
  if coalesce(nullif(p ->> 'preferred_gender', ''), 'any') <> 'any' then
    insert into public.request_requirements (request_id, kind, value) values (v_id, 'gender', p ->> 'preferred_gender');
  end if;
  if coalesce((p ->> 'trusted_only')::boolean, false) then
    insert into public.request_requirements (request_id, kind, value) values (v_id, 'verified', 'true');
  end if;
  if nullif(p ->> 'writing_language', '') is not null then
    insert into public.request_requirements (request_id, kind, value, is_mandatory)
    values (v_id, 'language', p ->> 'writing_language', true);
  end if;

  return v_id;
end;
$$;

revoke execute on function public.save_request(jsonb) from public, anon;
grant execute on function public.save_request(jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- What's missing before a request can be published? (empty array = ready)
-- ---------------------------------------------------------------------
create or replace function public.request_publish_problems(p_request uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.requests%rowtype;
  v text[] := '{}';
begin
  select * into r from public.requests where id = p_request;
  if r.id is null then return array['not_found']; end if;
  if length(coalesce(r.title, '')) < 3 then v := array_append(v, 'title'); end if;
  if not exists (select 1 from public.request_dates d where d.request_id = r.id and d.status = 'scheduled') then
    v := array_append(v, 'dates');
  elsif not exists (select 1 from public.request_dates d where d.request_id = r.id and d.status = 'scheduled'
                    and d.on_date >= (now() at time zone 'Asia/Kolkata')::date) then
    v := array_append(v, 'dates_past');
  end if;
  if exists (select 1 from public.request_dates d where d.request_id = r.id and d.status = 'scheduled'
             and d.start_time is null and r.default_start_time is null) then
    v := array_append(v, 'time');
  end if;
  if r.service_mode = 'in_person' and coalesce(r.place_name, r.city, r.full_address) is null then
    v := array_append(v, 'place');
  end if;
  if r.district_id is null and r.service_mode = 'in_person' then v := array_append(v, 'district'); end if;
  return v;
end;
$$;

grant execute on function public.request_publish_problems(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Lifecycle actions: publish / unpublish / cancel / archive / restore.
-- ---------------------------------------------------------------------
create or replace function public.set_request_status(p_request uuid, p_action text, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.requests%rowtype;
  v_problems text[];
  v_to public.request_status;
begin
  select * into r from public.requests where id = p_request and deleted_at is null for update;
  if r.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if p_action in ('publish', 'unpublish') and not public.has_permission_in('requests.publish', r.district_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_action in ('cancel', 'archive', 'restore') and not public.has_permission_in('requests.archive', r.district_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  case p_action
    when 'publish' then
      if r.status not in ('draft') then
        raise exception 'invalid_transition' using errcode = '22023';
      end if;
      v_problems := public.request_publish_problems(p_request);
      if cardinality(v_problems) > 0 then
        return jsonb_build_object('ok', false, 'problems', to_jsonb(v_problems));
      end if;
      v_to := 'published';
    when 'unpublish' then
      if r.status <> 'published' then raise exception 'invalid_transition' using errcode = '22023'; end if;
      if exists (select 1 from public.request_allocations a where a.request_id = r.id
                 and a.status in ('proposed', 'accepted')) then
        return jsonb_build_object('ok', false, 'problems', to_jsonb(array['has_allocations']));
      end if;
      v_to := 'draft';
    when 'cancel' then
      if r.status in ('completed', 'not_completed', 'archived', 'cancelled') then
        raise exception 'invalid_transition' using errcode = '22023';
      end if;
      v_to := 'cancelled';
    when 'archive' then
      if r.status = 'published' then raise exception 'invalid_transition' using errcode = '22023'; end if;
      v_to := 'archived';
    when 'restore' then
      if r.status not in ('archived', 'cancelled') then raise exception 'invalid_transition' using errcode = '22023'; end if;
      v_to := 'draft';
    else
      raise exception 'invalid_action' using errcode = '22023';
  end case;

  perform set_config('agathiran.privileged', 'on', true);
  update public.requests set
    status = v_to,
    published_at = case when v_to = 'published' then coalesce(published_at, now()) else published_at end,
    published_by = case when v_to = 'published' then auth.uid() else published_by end,
    archived_at = case when v_to = 'archived' then now() when p_action = 'restore' then null else archived_at end,
    closed_at = case when v_to = 'cancelled' then now() else closed_at end,
    closed_by = case when v_to = 'cancelled' then auth.uid() else closed_by end
  where id = p_request;
  perform set_config('agathiran.privileged', 'off', true);

  update public.request_status_history set note = left(p_note, 500)
   where id = (select max(id) from public.request_status_history where request_id = p_request) and p_note is not null;

  perform public.write_audit('request_' || p_action, 'requests', p_request::text,
    coalesce(p_note, initcap(p_action)), jsonb_build_object('status', r.status), jsonb_build_object('status', v_to));

  return jsonb_build_object('ok', true, 'status', v_to);
end;
$$;

revoke execute on function public.set_request_status(uuid, text, text) from public, anon;
grant execute on function public.set_request_status(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- Duplicate a request as a new draft (fields, private details, dates).
-- ---------------------------------------------------------------------
create or replace function public.duplicate_request(p_request uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.requests%rowtype;
  v_new uuid;
begin
  select * into r from public.requests where id = p_request and deleted_at is null;
  if r.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not (public.has_permission_in('requests.view_all', r.district_id) or r.created_by = auth.uid())
     or not public.has_permission_in('requests.create', r.district_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  insert into public.requests (
    category_id, title, subject, description, content_language, writing_language, volunteers_needed,
    district_id, location_id, city, area, place_name, full_address, maps_url, service_mode,
    default_start_time, default_end_time, default_arrival_time, default_gate_close_time, time_notes,
    class_course, exam_name, exam_type, exam_rules, travel_from, travel_to, travel_mode, pages_or_material,
    what_to_bring, public_note, special_instructions, urgency, trusted_only, preferred_gender,
    created_via, duplicated_from, created_by, updated_by)
  select
    category_id, left(title || ' (copy)', 160), subject, description, content_language, writing_language, volunteers_needed,
    district_id, location_id, city, area, place_name, full_address, maps_url, service_mode,
    default_start_time, default_end_time, default_arrival_time, default_gate_close_time, time_notes,
    class_course, exam_name, exam_type, exam_rules, travel_from, travel_to, travel_mode, pages_or_material,
    what_to_bring, public_note, special_instructions, urgency, trusted_only, preferred_gender,
    'duplicate', r.id, auth.uid(), auth.uid()
  from public.requests where id = p_request
  returning id into v_new;

  insert into public.request_private_details (request_id, beneficiary_name, beneficiary_gender, disability_notes,
    contact_name, contact_phone, contact_relationship, internal_notes, share_contact_with_allocated, updated_by)
  select v_new, beneficiary_name, beneficiary_gender, disability_notes, contact_name, contact_phone,
         contact_relationship, internal_notes, share_contact_with_allocated, auth.uid()
  from public.request_private_details where request_id = p_request;

  insert into public.request_dates (request_id, on_date, start_time, end_time, arrival_time, gate_close_time,
                                    subject, writing_language, volunteers_needed, note, sort_order)
  select v_new, on_date, start_time, end_time, arrival_time, gate_close_time, subject, writing_language,
         volunteers_needed, note, sort_order
  from public.request_dates where request_id = p_request and status <> 'cancelled';

  insert into public.request_requirements (request_id, kind, value, is_mandatory)
  select v_new, kind, value, is_mandatory from public.request_requirements where request_id = p_request;

  perform public.write_audit('request_duplicate', 'requests', v_new::text, 'Duplicated from ' || p_request::text);
  return v_new;
end;
$$;

revoke execute on function public.duplicate_request(uuid) from public, anon;
grant execute on function public.duplicate_request(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Possible duplicates: similar title, same category, overlapping week.
-- Invoker rights: only returns requests the caller can already see.
-- ---------------------------------------------------------------------
create or replace function public.find_similar_requests(
  p_title text, p_category smallint, p_first_date date default null, p_exclude uuid default null)
returns table (id uuid, title text, status public.request_status, first_date date, similarity real)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id, r.title, r.status, r.first_date, extensions.similarity(r.title, p_title) as similarity
  from public.requests r
  where r.deleted_at is null
    and r.status not in ('archived', 'cancelled')
    and (p_exclude is null or r.id <> p_exclude)
    and r.category_id = p_category
    and (p_first_date is null or r.first_date is null or abs(r.first_date - p_first_date) <= 7)
    and extensions.similarity(r.title, p_title) > 0.35
  order by similarity desc
  limit 5;
$$;

grant execute on function public.find_similar_requests(text, smallint, date, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- AI usage quota (protects the free Gemini tier). Per-user and global per day.
-- ---------------------------------------------------------------------
create table public.ai_usage (
  id         bigint generated always as identity primary key,
  user_id    uuid references public.profiles (id) on delete set null,
  kind       text not null check (kind in ('text', 'image', 'pdf')),
  ok         boolean not null default true,
  created_at timestamptz not null default now()
);
create index ai_usage_day_idx on public.ai_usage (created_at);
alter table public.ai_usage enable row level security;
create policy "ai usage visible to staff" on public.ai_usage for select to authenticated
  using (public.has_permission('analytics.view'));

insert into public.app_settings (key, value, description) values
  ('ai.daily_limit_per_user', '30', 'AI extractions per staff member per day'),
  ('ai.daily_limit_total', '200', 'AI extractions per day for the whole trust (keep under the Gemini free quota)')
on conflict (key) do nothing;

create or replace function public.consume_ai_quota(p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_limit int;
  v_total_limit int;
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  if not public.has_permission('requests.create') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select coalesce((value #>> '{}')::int, 30) into v_user_limit from public.app_settings where key = 'ai.daily_limit_per_user';
  select coalesce((value #>> '{}')::int, 200) into v_total_limit from public.app_settings where key = 'ai.daily_limit_total';
  -- Serialise concurrent callers so the limit can't be overshot.
  perform pg_advisory_xact_lock(hashtext('ai_quota'));
  if (select count(*) from public.ai_usage where created_at >= v_today and user_id = auth.uid()) >= coalesce(v_user_limit, 30)
     or (select count(*) from public.ai_usage where created_at >= v_today) >= coalesce(v_total_limit, 200) then
    return false;
  end if;
  insert into public.ai_usage (user_id, kind) values (auth.uid(), p_kind);
  return true;
end;
$$;

revoke execute on function public.consume_ai_quota(text) from public, anon;
grant execute on function public.consume_ai_quota(text) to authenticated;

-- ---------------------------------------------------------------------
-- Open volunteer spots for a PUBLISHED request (aggregate only — anonymous
-- visitors can't read allocations, so this definer function exposes just the number).
-- ---------------------------------------------------------------------
create or replace function public.request_open_spots(p_request uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(greatest(
           coalesce(d.volunteers_needed, r.volunteers_needed)
           - (select count(*) from public.request_allocations a
               where a.request_date_id = d.id and a.status in ('proposed', 'accepted', 'completed') and not a.is_backup)
           - (select count(*) from public.external_assignments e where e.request_date_id = d.id and e.cancelled_at is null),
           0)), 0)::int
  from public.request_dates d
  join public.requests r on r.id = d.request_id
  where d.request_id = p_request and r.status = 'published' and d.status = 'scheduled'
    and d.on_date >= (now() at time zone 'Asia/Kolkata')::date;
$$;

grant execute on function public.request_open_spots(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Public discovery with filters (anonymous-safe; RLS applies).
-- ---------------------------------------------------------------------
create or replace function public.search_public_requests(
  p_category_ids smallint[] default null,
  p_district_ids smallint[] default null,
  p_language     text default null,
  p_from         date default null,
  p_to           date default null,
  p_query        text default null,
  p_urgent_only  boolean default false,
  p_limit        integer default 24,
  p_offset       integer default 0)
returns table (
  id uuid, slug text, title text, category_key text, category_en text, category_ta text,
  district_en text, district_ta text, city text, place_name text, urgency public.urgency_level,
  first_date date, last_date date, date_count integer, volunteers_needed integer, spots_open integer,
  service_mode text, total_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with base as (
    select r.*, c.key as ckey, c.name_en as cen, c.name_ta as cta, d.name_en as den, d.name_ta as dta
    from public.requests r
    join public.assistance_categories c on c.id = r.category_id
    left join public.districts d on d.id = r.district_id
    where r.status = 'published' and r.deleted_at is null
      and r.last_date >= (now() at time zone 'Asia/Kolkata')::date
      and (p_category_ids is null or cardinality(p_category_ids) = 0 or r.category_id = any (p_category_ids))
      and (p_district_ids is null or cardinality(p_district_ids) = 0 or r.district_id = any (p_district_ids))
      and (not coalesce(p_urgent_only, false) or r.urgency = 'urgent')
      and (p_query is null or length(trim(p_query)) = 0
           or r.title ilike '%' || replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
           or r.city ilike '%' || replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%')
      and (p_language is null or r.writing_language = p_language
           or exists (select 1 from public.request_dates rd where rd.request_id = r.id and rd.writing_language = p_language))
      and (p_from is null or exists (select 1 from public.request_dates rd where rd.request_id = r.id
                                     and rd.status = 'scheduled' and rd.on_date >= p_from
                                     and (p_to is null or rd.on_date <= p_to)))
  )
  select b.id, b.slug, b.title, b.ckey, b.cen, b.cta, b.den, b.dta, b.city, b.place_name, b.urgency,
         b.first_date, b.last_date,
         (select count(*) from public.request_dates rd where rd.request_id = b.id and rd.status = 'scheduled')::int,
         b.volunteers_needed,
         public.request_open_spots(b.id),
         b.service_mode,
         count(*) over ()
  from base b
  order by (b.urgency = 'urgent') desc, b.first_date asc
  limit least(greatest(coalesce(p_limit, 24), 1), 60) offset greatest(coalesce(p_offset, 0), 0);
$$;

grant execute on function public.search_public_requests(smallint[], smallint[], text, date, date, text, boolean, integer, integer) to anon, authenticated;

