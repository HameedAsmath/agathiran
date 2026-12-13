# Notifications

> Status: **in-app notifications live since Phase 4** (written by the workflow functions: allocation, allocation cancelled, interest confirmed, kindly "not selected", withdrawal, completion thanks, account approved). Email and push delivery, Realtime updates and the notification centre UI are Phase 5. Known gap: notification text written by database functions is English-only — Phase 5 renders them from bilingual templates using the type + request.

## Channels

| Channel | Storage | Delivery |
|---|---|---|
| In-app | `notifications` (per user, `read_at`, deep `link_path`) | Supabase Realtime subscription on the user's rows |
| Email | `email_delivery_logs` | Provider interface (`brevo` / `resend` / `console`) |
| Web Push | `push_subscriptions`, `push_delivery_logs` | `web-push` with VAPID keys from a Server Action / job |

Preferences: `notification_preferences` (email/push toggles per type, quiet hours). Essential messages (allocation confirmations, account approval) are always sent in-app.

## Rules

- **No duplicates:** every notification carries a `dedupe_key` (e.g. `new_request:<id>`); a unique index on `(user_id, dedupe_key)` rejects repeats.
- **Delivery truth:** an email is `accepted` when the provider accepts the API call; it becomes `delivered` / `bounced` / `failed` only from the provider's webhook (`/api/webhooks/email`, verified with `EMAIL_WEBHOOK_SECRET`).
- Failed email/push deliveries raise `admin_alerts` (`email_failure`, `push_failure`), deduplicated.
- Push subscriptions that return 404/410 are revoked automatically.
- Notifications are written with the user's preferred language (`profiles.preferred_locale`).

## Matching (Phase 4)

On publish, eligible volunteers = active + matching location/district + category (or "can help anything") + language (when the request specifies one) + availability. Admins preview the recipient list and count before sending.

## iPhone

Web Push on iOS only works after **Share → Add to Home Screen** and opening the app from the Home Screen; permission must be requested from a user tap. The install guide strings are in `messages/*.json` → `pwa`. We never ask for permission on first page load.
