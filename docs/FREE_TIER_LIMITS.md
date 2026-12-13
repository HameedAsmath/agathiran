# Free-tier limits & fallbacks

Checked **December 2026**. Providers change limits — re-verify on each provider's official pricing page before launch.

| Service | Free allowance (as published) | What we use it for | Risk / fallback |
|---|---|---|---|
| **Supabase Free** | 500 MB database, 1 GB file storage, 5 GB egress, 50,000 MAU, 2 active projects. **Paused after 7 days of inactivity** (manual resume). | DB, Auth, Realtime, private document storage | Pausing is the biggest risk for a small trust. Scheduled jobs (lifecycle every 30 min, dispatch every minute, engagement daily) keep the project active. Visit tracking writes at most one row update per user per 15 minutes. Keep large media out of Supabase Storage (use R2). |
| **Vercel Hobby** | Free, but **limited to non-commercial personal use**; cron jobs at most **once per day**. | App hosting (optional) | A charitable trust's site is arguably non-commercial, but Vercel's docs don't address nonprofits explicitly — **confirm with Vercel or choose another host**. The app is host-agnostic: Netlify (where v1 runs) or Cloudflare Workers (via OpenNext) are alternatives. Don't rely on Vercel cron for anything more frequent than daily — use Supabase `pg_cron` instead. |
| **Brevo Free** (recommended email) | 300 emails/day, resets daily, no rollover; "Sent with Brevo" footer on free plan; SMTP + API + webhooks. | Auth emails (as custom SMTP), notifications, announcements | The dispatcher enforces our own `EMAIL_DAILY_LIMIT` (280) per day; past it, email is skipped and logged while in-app + push still go out. Essential emails are prioritised by being sent as they happen. |
| **Resend Free** (alternative) | 100 emails/day, 3,000/month; sending pauses when exceeded. | Swap-in via `EMAIL_PROVIDER=resend` | Tighter daily cap than Brevo. |
| **Supabase built-in email** | Very low hourly limit; for testing only. | — | Must configure custom SMTP (Brevo) before launch, or signups will stall. |
| **Gemini API Free** | Per-project limits shown only in Google AI Studio; reported Flash limits vary widely (≈20 – 1,500 requests/day depending on model and date). Models are retired regularly. | Parsing WhatsApp text, screenshots, PDFs into draft requests | Model id configurable (`GEMINI_MODEL`). Every AI flow has a manual path and a rule-based parser fallback (ported from v1). Never auto-publishes. Our own daily caps (`ai.daily_limit_per_user` = 30, `ai.daily_limit_total` = 200 in app settings) keep usage under the free quota; when reached, the built-in reader is used automatically. Note: free-tier prompts may be used by Google to improve products — avoid sending beneficiaries' private details. |
| **Web Push (VAPID)** | Free (browser vendors' push services) | Notifications | iOS requires Home-Screen install (16.4+). |
| **Supabase Realtime** | Free plan: 200 concurrent connections, 2 million messages/month (verify current figures). | Live bell + chat threads | Only two small subscriptions per open page; pages also refresh on becoming visible, so nothing breaks if Realtime is busy. |
| **pg_cron + pg_net** | Included in Supabase Free | Lifecycle, reminders, dispatch (every minute), engagement levels (daily) | Each dispatch call is one small HTTP request (~43k/month) to our own app — well within host free tiers. |
| **Cloudflare R2 Free** | 10 GB storage, generous free operations, **no egress fees** (verify current figures). | Public media (optional, not used yet — posters are generated in the browser and downloaded) | Supabase Storage as fallback. Never for private documents. |
| **Browser Speech Recognition** | Free, on-device/vendor | Voice onboarding, dictation | Not available in all browsers (e.g. Firefox); Tamil quality varies. Text input always available. |

No paid service is required for any feature.

Sources:
- [Supabase pricing](https://supabase.com/pricing)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby) · [Vercel cron usage & pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing)
- [Brevo free plan limits](https://help.brevo.com/hc/en-us/articles/208580669)
- [Resend account quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits)
- [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
