# Notifications

> Status: **complete in Phase 5** — in-app centre with live bell, email (Brevo / Resend / Mailpit / console), Web Push, reminders, announcements, "notify matching volunteers", delivery logs and failure alerts.

## Channels

| Channel | Storage | Delivery |
|---|---|---|
| In-app | `notifications` (per user, `type`, `params`, `read_at`, `link_path`) | `/notifications` page + header bell; live via Supabase Realtime |
| Email | `email_delivery_logs` | `src/lib/email/provider.ts` (`brevo` / `resend` / `mailpit` / `console`) |
| Web Push | `push_subscriptions`, `push_delivery_logs` | `web-push` with VAPID keys (`src/lib/push/send.ts`) |

## How a notification travels

1. Database functions (allocation, interests, comments, messages, announcements, reminders…) insert a row in `notifications` with a `type`, `params` (e.g. `actor`) and a `dedupe_key`. Writing the row is part of the same transaction as the action, so a notification never exists for an action that failed.
2. The dispatcher (`src/lib/notify/dispatch.ts`) picks up rows with `dispatched_at is null`, claims each with a conditional update (so two runs never send twice), and decides channels with `channelsFor()` (`src/lib/notify/channels.ts`) from the type rules and the person's `notification_preferences`.
3. Text is rendered per person in their language (`profiles.preferred_locale`) from `messages/*.json` → `notif.<type>.title/body` — the database never stores the final wording, so English and Tamil are both exact. Announcements are sent as the coordinator wrote them.
4. The dispatcher runs:
   - right after a user action (`triggerDispatch()` uses `after()`, so the response isn't delayed), and
   - every minute from `pg_cron` (`agathiran-dispatch` → `private.call_dispatcher()` → `pg_net` POST to `/api/jobs/dispatch` with `Authorization: Bearer CRON_SECRET`) as a safety net.

## Rules

- **No duplicates:** `dedupe_key` + unique index on `(user_id, dedupe_key)`; announcements refuse an identical send within 10 minutes (`errors.duplicateSend`).
- **Essential emails** (chosen for a request, assignment changed, account approved, reminders) are sent even if the person switched off general emails; announcement/nearby-request emails respect the switch.
- **Daily email budget:** `EMAIL_DAILY_LIMIT` (default 280, under Brevo's 300/day). Past the budget, in-app and push still go out; email is skipped and logged.
- **Delivery truth:** email is `accepted` when the provider accepts it; `delivered` / `bounced` / `failed` only from the provider webhook `/api/webhooks/email?token=EMAIL_WEBHOOK_SECRET` (Brevo and Resend event formats mapped).
- Failed email deliveries raise an `email_failure` admin alert (deduplicated).
- Push subscriptions answering 404/410 are revoked automatically.
- Comments and messages pass through `mask_contacts()` — phone numbers and emails are hidden (`••••`) before saving.

## Types

`allocation`, `allocation_cancelled`, `interest_confirmed`, `not_selected` (kind wording, keeps the volunteer in the pool), `volunteer_withdrawal`, `mention`, `comment_reply`, `direct_message`, `new_request_nearby`, `urgent_request`, `assignment_reminder` (day before + 2 h before, cron `agathiran-reminders` every 15 min), `completion_update`, `account_approved`, `announcement`.

## Matching volunteers (announcements and "Notify volunteers nearby")

- **Notify volunteers nearby** (request page, published requests): active volunteers whose district, kinds of help ("can help with anything" counts) and languages match. Coordinators see the count and the first names before sending; each person is told about a request once.
- **Announcements** (`/admin/announcements`, permission `announcements.send`, password re-check): audience by districts, languages, kinds of help, tags, or "offered to help with request X"; recipient preview before sending; channels in-app (always) + optional email + push; friendly template text in both languages.

## Realtime

The bell and open conversations subscribe with `subscribeToChanges()` (`src/lib/supabase/realtime.ts`). It loads the session and calls `realtime.setAuth()` **before** joining — joining earlier registers the listener as anonymous and RLS then hides every change. Each channel gets a unique topic (React may mount twice). Pages also refresh when they become visible again, because phones pause sockets in the background.

## Phone notifications (Web Push)

- `/settings` → **Phone notifications**: permission is requested only after the person taps *Turn on* — never on page load. Includes *Send a test* and *Turn off*.
- **iPhone:** Web Push works only on iOS 16.4+ after **Share → Add to Home Screen** and opening from the Home Screen. When the page is opened in Safari, settings shows a 3-step picture guide instead of the button.
- **Android/desktop:** when the browser offers installation, an *Install the app* button appears.
- Generate keys once: `pnpm dlx web-push generate-vapid-keys` → `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:…`.

## Local testing

- Emails go to **Mailpit**: http://127.0.0.1:54324 (`EMAIL_PROVIDER=mailpit`).
- After `supabase db reset`, re-insert the dispatcher config (the cron call needs it):

  ```sql
  insert into private.job_config(key, value) values
    ('dispatch_url', 'http://host.docker.internal:3001/api/jobs/dispatch'),
    ('cron_secret', '<CRON_SECRET from .env.local>')
  on conflict (key) do update set value = excluded.value;
  ```
