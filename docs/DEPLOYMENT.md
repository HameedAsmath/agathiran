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
4. **Auth → Email:** turn **off** *Confirm email* (volunteers sign up without confirming; every new account still needs a coordinator's approval); minimum password length 8. Keep *Secure email change* on.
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
| Vercel Hobby (chosen; `vercel.json` runs it in Mumbai, `bom1`) | Easiest; **check the non-commercial-use restriction** for a charitable trust (see FREE_TIER_LIMITS.md). |
| Netlify Free | v1 already runs there; supports Next.js via its runtime. |
| Cloudflare Workers | Via OpenNext adapter; generous free tier, commercial use allowed. |

## 4. Scheduled jobs

Supabase `pg_cron` (free) runs everything; no host cron is needed (Vercel Hobby cron is limited to once per day).

| Job | Schedule | What it does |
|---|---|---|
| `agathiran-lifecycle` | every 30 min | request/date status changes, alerts |
| `agathiran-reminders` | every 15 min | assignment reminders (day before, 2 h before) |
| `agathiran-dispatch` | every minute | calls `/api/jobs/dispatch` to send pending email/push |

Enable the **pg_cron** and **pg_net** extensions (Database → Extensions), then tell the dispatcher where the app lives (SQL Editor, once; the secret must equal `CRON_SECRET`):

```sql
insert into private.job_config(key, value) values
  ('dispatch_url', 'https://YOUR_DOMAIN/api/jobs/dispatch'),
  ('cron_secret', 'SAME_VALUE_AS_CRON_SECRET')
on conflict (key) do update set value = excluded.value;
```

## 5. Email and phone notifications

1. **Brevo:** create a free account, verify the sending domain (SPF/DKIM), create an API key → `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`. Keep `EMAIL_DAILY_LIMIT=280`.
2. **Delivery webhook:** Brevo → Transactional → Settings → Webhooks → URL `https://YOUR_DOMAIN/api/webhooks/email?token=EMAIL_WEBHOOK_SECRET`, events *delivered, hard bounce, soft bounce, blocked, error*. (Resend: same URL in its webhook settings.)
3. **VAPID keys:** `pnpm dlx web-push generate-vapid-keys` → `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:you@yourdomain`. Changing the keys later invalidates every phone subscription.
4. **Realtime:** the migrations add `messages` and `notifications` to the `supabase_realtime` publication — nothing to switch on.
5. Set `NEXT_PUBLIC_SITE_URL` to the production URL (used in email links).

## 6. Production readiness checklist

- [ ] All variables from `.env.example` set on the host; `NEXT_PUBLIC_SITE_URL` is the real https URL.
- [ ] `pnpm build` passes on the host; Node 24 (`package.json` → `engines`).
- [ ] `pnpm supabase db push` applied every migration; `seed.sql` run once; first Super Admin created.
- [ ] Auth: confirm email **off**, SMTP (Brevo) configured, redirect URLs include the production domain, JWT hook enabled.
- [ ] `private.job_config` set (dispatch URL + `CRON_SECRET`); pg_cron jobs listed: `select jobname, schedule from cron.job;` → lifecycle, reminders, dispatch, engagement, rate-limit cleanup.
- [ ] Brevo webhook pointing to `/api/webhooks/email?token=…`; sending domain verified.
- [ ] VAPID keys generated for production.
- [ ] Response headers on any page include `Content-Security-Policy` with a nonce and `Strict-Transport-Security` (check with `curl -sI https://YOUR_DOMAIN/`).
- [ ] Supabase backups: Free plan has no point-in-time recovery — turn on the weekly copy with `pnpm backup:auto on` (the Free plan has no backups to download). See [BACKUPS.md](./BACKUPS.md).

## 7. Post-deploy checks

- Sign up with a real email → goes straight to onboarding (no confirmation email) → account shows "waiting for approval".
- Forgot password → link → reset → login.
- `/admin` refuses a volunteer; works for the Super Admin.
- Switch language; test larger text; test dark mode.
- Settings → Phone notifications → Turn on → Send a test (Android Chrome; iPhone from the Home Screen).
- Coordinator: Notify volunteers nearby on a published request → email arrives, Brevo log shows *delivered*.
- Send a message to coordinators → reply appears live without reloading.
- Run Lighthouse (PWA + accessibility) on `/` and `/signup`.
