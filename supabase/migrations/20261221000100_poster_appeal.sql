-- =====================================================================
-- Posters: "Appeal" layout (default) + a picture library Super Admin manages.
--   * poster_templates.layout gains 'appeal'; new default template 'appeal_navy'
--   * poster_images: uploaded pictures, optional default per kind of help or for all
--   * storage bucket 'poster-art' (public read — posters are public; never private data)
--   * only a Super Admin can upload, change defaults or delete pictures
-- =====================================================================

alter table public.poster_templates drop constraint if exists poster_templates_layout_check;
alter table public.poster_templates
  add constraint poster_templates_layout_check check (layout in ('classic', 'bold', 'minimal', 'card', 'appeal'));

update public.poster_templates set is_default = false where is_default and key <> 'appeal_navy';
insert into public.poster_templates (key, name, layout, config, is_default) values
  ('appeal_navy', 'Navy appeal', 'appeal',
   '{"primary":"#1c3d6e","accent":"#f6c33a","secondary":"#e8590c","background":"#fbf6ec","text":"#1b2433","pattern":"none","fields":{"date":true,"time":true,"place":true,"needed":true,"contact":true,"qr":true,"logo":true}}',
   true)
on conflict (key) do update set is_default = true;

-- ---------------------------------------------------------------------
-- Picture library
-- ---------------------------------------------------------------------
create table if not exists public.poster_images (
  id           uuid primary key default gen_random_uuid(),
  storage_path text not null unique check (storage_path ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$'),
  label        text not null default '' check (char_length(label) <= 80),
  category_id  smallint references public.assistance_categories (id) on delete set null,  -- default for this kind of help
  is_default   boolean not null default false,                                           -- default for all posters
  uploaded_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);
create unique index if not exists poster_images_one_default on public.poster_images (is_default) where is_default;
create unique index if not exists poster_images_one_per_category on public.poster_images (category_id) where category_id is not null;

alter table public.poster_images enable row level security;
grant select, insert, update, delete on public.poster_images to authenticated;

drop policy if exists "poster images readable by staff" on public.poster_images;
create policy "poster images readable by staff" on public.poster_images for select to authenticated
  using (public.is_staff());
drop policy if exists "poster images managed by super admin" on public.poster_images;
create policy "poster images managed by super admin" on public.poster_images for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin() and (uploaded_by is null or uploaded_by = auth.uid()));

-- Public bucket: anyone can view a poster picture by its link (they appear on public posters).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('poster-art', 'poster-art', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "poster-art: super admin upload" on storage.objects;
create policy "poster-art: super admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'poster-art' and public.is_super_admin());
drop policy if exists "poster-art: super admin delete" on storage.objects;
create policy "poster-art: super admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'poster-art' and public.is_super_admin());
-- Staff can list the bucket (needed for delete to find the file; viewing by link is public anyway).
drop policy if exists "poster-art: staff read" on storage.objects;
create policy "poster-art: staff read" on storage.objects for select to authenticated
  using (bucket_id = 'poster-art' and public.is_staff());
