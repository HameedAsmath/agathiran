-- =====================================================================
-- One-time bootstrap of the FIRST Super Admin.
-- There is deliberately NO public route that can do this.
--
-- 1. The person signs up normally on the website and confirms their email.
-- 2. A project owner runs this in Supabase Dashboard → SQL Editor
--    (or psql as postgres), replacing the email below.
-- 3. The person signs out and back in (to refresh their session claims).
-- Every further admin is created by that Super Admin inside the app.
-- =====================================================================
do $$
declare
  v_email text := 'REPLACE_WITH_EMAIL@example.org';
  v_user uuid;
begin
  select id into v_user from public.profiles where email = v_email;
  if v_user is null then
    raise exception 'No profile with email %. Sign up and confirm the email first.', v_email;
  end if;

  update public.profiles
     set account_status = 'active', approved_at = now(), onboarding_done_at = coalesce(onboarding_done_at, now())
   where id = v_user;

  insert into public.user_roles (user_id, role_id)
  select v_user, id from public.roles where key in ('super_admin', 'volunteer')
  on conflict do nothing;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, summary)
  values (null, 'bootstrap_super_admin', 'profiles', v_user::text, 'First Super Admin created via SQL bootstrap');

  raise notice 'Super Admin granted to %', v_email;
end $$;
