-- =====================================================================
-- Agathiran Trust — Phase 2: user management functions
-- =====================================================================

-- ---------------------------------------------------------------------
-- Save the caller's volunteer profile in ONE transaction.
-- Payload is validated by Zod on the server first; constraints re-validate here.
-- ---------------------------------------------------------------------
create or replace function public.save_my_volunteer_profile(p jsonb, p_complete boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = v_uid and account_status in ('disabled', 'archived')) then
    raise exception 'inactive' using errcode = '42501';
  end if;

  update public.profiles
     set full_name = coalesce(nullif(trim(p ->> 'full_name'), ''), full_name),
         onboarding_done_at = case when p_complete then coalesce(onboarding_done_at, now()) else onboarding_done_at end
   where id = v_uid;

  insert into public.volunteer_profiles as vp (
    user_id, phone, whatsapp_same_as_phone, whatsapp, area, district_id, state, gender,
    highest_education, subjects, available_weekdays, available_any_day, can_help_anything,
    emergency_contact_name, emergency_contact_phone, bio, show_area_publicly, show_photo_publicly, joined_by_voice)
  values (
    v_uid,
    nullif(p ->> 'phone', ''),
    coalesce((p ->> 'whatsapp_same_as_phone')::boolean, true),
    nullif(p ->> 'whatsapp', ''),
    nullif(trim(p ->> 'area'), ''),
    nullif(p ->> 'district_id', '')::smallint,
    coalesce(nullif(p ->> 'state', ''), 'Tamil Nadu'),
    nullif(p ->> 'gender', ''),
    nullif(trim(p ->> 'highest_education'), ''),
    coalesce(array(select jsonb_array_elements_text(p -> 'subjects')), '{}'),
    coalesce(array(select (jsonb_array_elements_text(p -> 'available_weekdays'))::smallint), '{}'),
    coalesce((p ->> 'available_any_day')::boolean, false),
    coalesce((p ->> 'can_help_anything')::boolean, false),
    nullif(trim(p ->> 'emergency_contact_name'), ''),
    nullif(p ->> 'emergency_contact_phone', ''),
    nullif(trim(p ->> 'bio'), ''),
    coalesce((p ->> 'show_area_publicly')::boolean, false),
    coalesce((p ->> 'show_photo_publicly')::boolean, true),
    coalesce((p ->> 'joined_by_voice')::boolean, false)
  )
  on conflict (user_id) do update set
    phone = excluded.phone,
    whatsapp_same_as_phone = excluded.whatsapp_same_as_phone,
    whatsapp = excluded.whatsapp,
    area = excluded.area,
    district_id = excluded.district_id,
    state = excluded.state,
    gender = excluded.gender,
    highest_education = excluded.highest_education,
    subjects = excluded.subjects,
    available_weekdays = excluded.available_weekdays,
    available_any_day = excluded.available_any_day,
    can_help_anything = excluded.can_help_anything,
    emergency_contact_name = excluded.emergency_contact_name,
    emergency_contact_phone = excluded.emergency_contact_phone,
    bio = excluded.bio,
    show_area_publicly = excluded.show_area_publicly,
    show_photo_publicly = excluded.show_photo_publicly,
    joined_by_voice = vp.joined_by_voice or excluded.joined_by_voice;

  -- Replace the many-to-many selections.
  delete from public.volunteer_categories where user_id = v_uid;
  insert into public.volunteer_categories (user_id, category_id)
  select v_uid, c.id from public.assistance_categories c
  where c.is_active and c.id in (select (jsonb_array_elements_text(coalesce(p -> 'category_ids', '[]')))::smallint);

  delete from public.volunteer_locations where user_id = v_uid;
  insert into public.volunteer_locations (user_id, location_id)
  select v_uid, l.id from public.supported_locations l
  where l.is_active and l.id in (select (jsonb_array_elements_text(coalesce(p -> 'location_ids', '[]')))::integer);

  delete from public.volunteer_districts where user_id = v_uid;
  insert into public.volunteer_districts (user_id, district_id)
  select v_uid, d.id from public.districts d
  where d.is_active and d.id in (select (jsonb_array_elements_text(coalesce(p -> 'district_ids', '[]')))::smallint);

  delete from public.volunteer_languages where user_id = v_uid;
  insert into public.volunteer_languages (user_id, language_code)
  select v_uid, l.code from public.languages l
  where l.is_active and l.code in (select jsonb_array_elements_text(coalesce(p -> 'language_codes', '[]')));

  insert into public.user_activity_events (user_id, event_type)
  values (v_uid, case when p_complete then 'onboarding_completed' else 'profile_updated' end);

  if p_complete then
    delete from public.onboarding_drafts where user_id = v_uid;
  end if;
end;
$$;

revoke execute on function public.save_my_volunteer_profile(jsonb, boolean) from public, anon;
grant execute on function public.save_my_volunteer_profile(jsonb, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- Server-side user search for the admin dashboard.
-- SECURITY DEFINER with an explicit permission check so filters on
-- volunteer data work for any user-viewing staff, while phone numbers are
-- returned only to staff with volunteers.view_contact.
-- ---------------------------------------------------------------------
create or replace function public.search_users(
  p_query        text default null,
  p_statuses     public.account_status[] default null,
  p_role_keys    text[] default null,
  p_staff_only   boolean default false,
  p_tag_ids      uuid[] default null,
  p_tag_mode     text default 'all',
  p_languages    text[] default null,
  p_district_ids smallint[] default null,
  p_category_ids smallint[] default null,
  p_engagement   public.engagement_level[] default null,
  p_verification public.verification_status[] default null,
  p_sort         text default 'created_desc',
  p_limit        integer default 25,
  p_offset       integer default 0)
returns table (
  id uuid, full_name text, email text, account_status public.account_status,
  engagement_level public.engagement_level, created_at timestamptz, last_seen_at timestamptz,
  onboarding_done boolean, phone text, area text, district_en text, district_ta text,
  verification_status public.verification_status, roles text[], is_staff boolean,
  tags jsonb, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_contact boolean := public.has_permission('volunteers.view_contact');
  v_pattern text;
begin
  if not (public.has_permission('users.view') or public.has_permission('volunteers.view')) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  p_limit := least(greatest(coalesce(p_limit, 25), 1), 100);
  p_offset := greatest(coalesce(p_offset, 0), 0);
  if p_query is not null and length(trim(p_query)) > 0 then
    v_pattern := '%' || replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  return query
  with base as (
    select p.id, p.full_name, p.email::text as email, p.account_status, p.engagement_level, p.created_at,
           p.last_seen_at, p.onboarding_done_at is not null as onboarding_done,
           case when v_contact then v.phone end as phone, v.area, d.name_en as district_en, d.name_ta as district_ta,
           coalesce(v.verification_status, 'unverified'::public.verification_status) as verification_status,
           coalesce((select array_agg(r.key order by r.key) from public.user_roles ur
                     join public.roles r on r.id = ur.role_id and r.deleted_at is null
                     where ur.user_id = p.id), '{}') as roles,
           exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
                   where ur.user_id = p.id and r.is_staff and r.deleted_at is null) as is_staff,
           coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'color', t.color) order by t.name)
                     from public.user_tag_assignments ta join public.tags t on t.id = ta.tag_id and t.deleted_at is null
                     where ta.user_id = p.id), '[]'::jsonb) as tags
    from public.profiles p
    left join public.volunteer_profiles v on v.user_id = p.id
    left join public.districts d on d.id = v.district_id
    where (v_pattern is null
           or p.full_name ilike v_pattern
           or p.email::text ilike v_pattern
           or (v_contact and v.phone ilike v_pattern)
           or v.area ilike v_pattern)
      and (p_statuses is null or p.account_status = any (p_statuses))
      and (p_engagement is null or p.engagement_level = any (p_engagement))
      and (p_verification is null or coalesce(v.verification_status, 'unverified') = any (p_verification))
      and (p_role_keys is null or exists (
            select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
            where ur.user_id = p.id and r.key = any (p_role_keys)))
      and (not coalesce(p_staff_only, false) or exists (
            select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
            where ur.user_id = p.id and r.is_staff and r.deleted_at is null))
      and (p_tag_ids is null or cardinality(p_tag_ids) = 0 or (
            case when p_tag_mode = 'any' then
              exists (select 1 from public.user_tag_assignments ta where ta.user_id = p.id and ta.tag_id = any (p_tag_ids))
            else
              (select count(distinct ta.tag_id) from public.user_tag_assignments ta
                where ta.user_id = p.id and ta.tag_id = any (p_tag_ids)) = cardinality(p_tag_ids)
            end))
      and (p_languages is null or cardinality(p_languages) = 0 or exists (
            select 1 from public.volunteer_languages vl where vl.user_id = p.id and vl.language_code = any (p_languages)))
      and (p_district_ids is null or cardinality(p_district_ids) = 0
           or v.district_id = any (p_district_ids)
           or exists (select 1 from public.volunteer_districts vd where vd.user_id = p.id and vd.district_id = any (p_district_ids))
           or exists (select 1 from public.volunteer_locations vl join public.supported_locations sl on sl.id = vl.location_id
                      where vl.user_id = p.id and sl.district_id = any (p_district_ids)))
      and (p_category_ids is null or cardinality(p_category_ids) = 0
           or coalesce(v.can_help_anything, false)
           or exists (select 1 from public.volunteer_categories vc where vc.user_id = p.id and vc.category_id = any (p_category_ids)))
  )
  select b.id, b.full_name, b.email, b.account_status, b.engagement_level, b.created_at, b.last_seen_at,
         b.onboarding_done, b.phone, b.area, b.district_en, b.district_ta, b.verification_status, b.roles,
         b.is_staff, b.tags, count(*) over () as total_count
  from base b
  order by
    case when p_sort = 'name_asc' then b.full_name end asc,
    case when p_sort = 'last_seen_desc' then b.last_seen_at end desc nulls last,
    case when p_sort = 'created_asc' then b.created_at end asc,
    b.created_at desc
  limit p_limit offset p_offset;
end;
$$;

revoke execute on function public.search_users from public, anon;
grant execute on function public.search_users to authenticated;

-- ---------------------------------------------------------------------
-- Overview counts for the admin home.
-- ---------------------------------------------------------------------
create or replace function public.admin_user_stats()
returns table (total bigint, pending bigint, active bigint, disabled bigint, archived bigint,
               staff bigint, volunteers bigint, documents_pending bigint, recently_joined bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('users.view') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
  select
    count(*),
    count(*) filter (where p.account_status = 'pending'),
    count(*) filter (where p.account_status = 'active'),
    count(*) filter (where p.account_status = 'disabled'),
    count(*) filter (where p.account_status = 'archived'),
    (select count(distinct ur.user_id) from public.user_roles ur join public.roles r on r.id = ur.role_id where r.is_staff),
    (select count(distinct ur.user_id) from public.user_roles ur join public.roles r on r.id = ur.role_id where r.key = 'volunteer'),
    (select count(*) from public.uploaded_documents u where u.review_status = 'pending' and u.deleted_at is null),
    count(*) filter (where p.created_at > now() - interval '14 days')
  from public.profiles p;
end;
$$;

revoke execute on function public.admin_user_stats() from public, anon;
grant execute on function public.admin_user_stats() to authenticated;

-- ---------------------------------------------------------------------
-- Replace a role's permission set atomically (Super Admin only).
-- ---------------------------------------------------------------------
create or replace function public.set_role_permissions(p_role uuid, p_keys text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.roles%rowtype;
begin
  if not public.is_super_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into v_role from public.roles where id = p_role and deleted_at is null;
  if v_role.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_role.key in ('super_admin', 'volunteer') then
    raise exception 'This role''s permissions are fixed' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(p_keys) k where k not in (select key from public.permissions)) then
    raise exception 'unknown_permission' using errcode = '22023';
  end if;

  delete from public.role_permissions where role_id = p_role and permission_key <> all (p_keys);
  insert into public.role_permissions (role_id, permission_key, granted_by)
  select p_role, k, auth.uid() from unnest(p_keys) k
  on conflict do nothing;
end;
$$;

revoke execute on function public.set_role_permissions(uuid, text[]) from public, anon;
grant execute on function public.set_role_permissions(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------------
-- Document review → volunteer verification status, retention date, audit.
-- ---------------------------------------------------------------------
create or replace function public.review_document(p_document uuid, p_decision public.verification_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc public.uploaded_documents%rowtype;
  v_days int;
begin
  if not public.has_permission('documents.verify') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_decision not in ('verified', 'rejected_document') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  select * into v_doc from public.uploaded_documents where id = p_document and deleted_at is null for update;
  if v_doc.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_doc.owner_id = auth.uid() then
    raise exception 'You cannot verify your own document' using errcode = '42501';
  end if;

  select coalesce((value #>> '{}')::int, 90) into v_days from public.app_settings where key = 'documents.retention_days';

  update public.uploaded_documents
     set review_status = p_decision, reviewed_by = auth.uid(), reviewed_at = now(),
         review_note = left(p_note, 500), retain_until = current_date + coalesce(v_days, 90)
   where id = p_document;

  update public.volunteer_profiles
     set verification_status = p_decision,
         verified_at = case when p_decision = 'verified' then now() end,
         verified_by = case when p_decision = 'verified' then auth.uid() end
   where user_id = v_doc.owner_id;

  insert into public.document_access_logs (document_id, accessed_by, action)
  values (p_document, auth.uid(), 'review');

  perform public.write_audit('review_document', 'uploaded_documents', p_document::text,
    'Document reviewed: ' || p_decision::text, null, jsonb_build_object('decision', p_decision));
end;
$$;

revoke execute on function public.review_document(uuid, public.verification_status, text) from public, anon;
grant execute on function public.review_document(uuid, public.verification_status, text) to authenticated;

-- A volunteer who uploads a proof moves themselves to "pending" review.
create or replace function public.after_document_upload()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind in ('address_proof', 'id_proof') then
    update public.volunteer_profiles
       set verification_status = 'pending'
     where user_id = new.owner_id and verification_status in ('unverified', 'rejected_document');
  end if;
  return null;
end;
$$;

create trigger uploaded_documents_after_insert after insert on public.uploaded_documents
  for each row execute function public.after_document_upload();

-- Tag usage counts for the tag manager.
create or replace view public.tag_usage
with (security_invoker = true) as
select t.id, t.name, t.color, t.description, t.created_at,
       (select count(*) from public.user_tag_assignments a where a.tag_id = t.id)::int as user_count
from public.tags t
where t.deleted_at is null;

revoke all on public.tag_usage from anon, public;
grant select on public.tag_usage to authenticated;
