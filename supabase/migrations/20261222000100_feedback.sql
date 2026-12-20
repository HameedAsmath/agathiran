-- =====================================================================
-- Feedback ("Stories from our community"): staff post it on behalf of the
-- people the trust helps; everyone, signed in or not, can read what is visible.
--   * Nothing can be saved without confirming the person's permission.
--   * The public never sees who typed it in, or hidden entries.
--   * Deleting really deletes: the audit log records the action, not the words.
-- =====================================================================

create table if not exists public.feedback (
  id            uuid primary key default gen_random_uuid(),
  quote_en      text check (char_length(quote_en) between 10 and 800),
  quote_ta      text check (char_length(quote_ta) between 10 and 800),
  display_name  text check (char_length(display_name) between 1 and 80),  -- null = "Name withheld"
  person        text not null default 'helped' check (person in ('helped', 'family', 'volunteer')),
  is_visible    boolean not null default true,
  is_featured   boolean not null default false,                            -- shown first
  consent_given boolean not null check (consent_given),
  created_by    uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint feedback_has_text check (quote_en is not null or quote_ta is not null)
);
create index if not exists feedback_public_idx on public.feedback (is_featured desc, created_at desc, id) where is_visible;

drop trigger if exists feedback_updated_at on public.feedback;
create trigger feedback_updated_at before update on public.feedback
  for each row execute function public.set_updated_at();
drop trigger if exists rl_feedback on public.feedback;
create trigger rl_feedback before insert on public.feedback
  for each row execute function public.rate_limit_trigger('feedback', '60', '3600');

create or replace function public.audit_feedback()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.write_audit(lower(tg_op) || '_feedback', 'feedback', coalesce(new.id, old.id)::text,
    case tg_op when 'INSERT' then 'Feedback added' when 'UPDATE' then 'Feedback edited' else 'Feedback deleted' end);
  return null;
end;
$$;
revoke execute on function public.audit_feedback() from public, anon, authenticated;
drop trigger if exists feedback_audit on public.feedback;
create trigger feedback_audit after insert or update or delete on public.feedback
  for each row execute function public.audit_feedback();

-- ---------------------------------------------------------------------
-- Permission: Admins and Communication Managers (Super Admins have everything)
-- ---------------------------------------------------------------------
insert into public.permissions (key, module, label, description, is_sensitive) values
  ('feedback.manage', 'communication', 'Manage public feedback', 'Post, edit, hide and delete feedback shown on the public website', false)
on conflict (key) do nothing;
insert into public.role_permissions (role_id, permission_key)
select id, 'feedback.manage' from public.roles where key in ('admin', 'communication_manager')
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Access. created_by is never readable through the API.
-- ---------------------------------------------------------------------
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select (id, quote_en, quote_ta, display_name, person, is_visible, is_featured, created_at) on public.feedback to anon, authenticated;
grant insert (quote_en, quote_ta, display_name, person, is_visible, is_featured, consent_given),
      update (quote_en, quote_ta, display_name, person, is_visible, is_featured, consent_given),
      delete on public.feedback to authenticated;

drop policy if exists "visible feedback is public" on public.feedback;
create policy "visible feedback is public" on public.feedback for select to anon, authenticated using (is_visible);
drop policy if exists "feedback managers" on public.feedback;
create policy "feedback managers" on public.feedback for all to authenticated
  using (public.has_permission('feedback.manage')) with check (public.has_permission('feedback.manage'));
