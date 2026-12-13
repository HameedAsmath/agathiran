# Deployment

## 1. Supabase project

1. Create a project (free tier) in region **ap-south-1 (Mumbai)**.
2. Link and push the schema:

   ```bash
   pnpm supabase login
   ```

   ```bash
   pnpm supabase link --project-ref YOUR_PROJECT_REF
   ```

   ```bash
   pnpm supabase db push
   ```

   Then run `supabase/seed.sql` once in the SQL Editor (reference data only).
3. **Auth → URL configuration:** Site URL = your production URL; add `https://YOUR_DOMAIN/**` to redirect URLs.
4. **Auth → Email:** enable *Confirm email*; minimum password length 8.
5. **Auth → Email templates:** paste `supabase/templates/confirmation.html`, `recovery.html`, `email_change.html` (they use `token_hash` links so emails work when opened on another device).
6. **Auth → SMTP:** configure Brevo SMTP (the built-in sender is for testing only).
7. **Auth → Hooks:** enable *Customize Access Token (JWT) Claims* → `public.custom_access_token_hook`.
8. Create the first Super Admin with `supabase/bootstrap_super_admin.sql`.

## 2. Environment variables

Set everything from `.env.example` in the host's dashboard. Server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `VAPID_PRIVATE_KEY`, `R2_*`, `BREVO_API_KEY`, `CRON_SECRET`) must **not** use the `NEXT_PUBLIC_` prefix.

## 3. Hosting

The app is a standard Next.js 16 app (`pnpm build`, `pnpm start`). Options:

| Host | Notes |
|---|---|
| Vercel Hobby | Easiest; **check the non-commercial-use restriction** for a charitable trust (see FREE_TIER_LIMITS.md). |
| Netlify Free | v1 already runs there; supports Next.js via its runtime. |
| Cloudflare Workers | Via OpenNext adapter; generous free tier, commercial use allowed. |

## 4. Scheduled jobs

Use Supabase `pg_cron` (free) for lifecycle transitions, alerts, reminders and keeping the free project active. Vercel Hobby cron is limited to once per day.

## 5. Post-deploy checks

- Sign up with a real email → confirm link opens on a phone → onboarding.
- Forgot password → link → reset → login.
- `/admin` refuses a volunteer; works for the Super Admin.
- Switch language; test larger text; test dark mode.
- Run Lighthouse (PWA + accessibility) on `/` and `/signup`.
