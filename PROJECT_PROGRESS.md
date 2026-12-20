# Project progress

_Read this first when resuming work._ Last updated: 2026-12-13 (Phase 7 complete).

## Reference

- v1 (vanilla JS + Supabase, still live): https://agathiran-trust-testing.netlify.app — reviewed for flows, Tamil wording, voice questions, the no-AI request parser (`prompts.js`), poster themes and the scribe/escort guide. v2 is a fresh build; v1 data is not migrated yet (see open questions).
- The full product brief is the source of requirements (phases 1–7).

## Phase 1 — Foundation ✅

**Built**
- Next.js 16 + TS strict + Tailwind v4 + Radix/shadcn-style components, Lucide, Framer Motion (respects reduced motion).
- Design system: teal/amber tokens (light + dark), Hind Madurai (Tamil + Latin) + Fraunces headings, focus rings, 44 px+ targets, "Larger text" comfort mode, skip link.
- i18n: next-intl, English + Tamil, cookie locale saved to profile; Tamil falls back to English per key; parity test.
- Supabase: 7 migrations — full normalised schema for all modules (requests with multi-date support, interests, allocations, withdrawals, external assignments, completion, comments, messaging, notifications, push, email logs, engagement, flags, alerts, posters, audit), RBAC with district scopes, RLS on every table, column grants, escalation guards, JWT claims hook, privileged RPCs, storage buckets.
- Seed: 39 permissions, 8 roles (3 system + 5 custom examples), 7 categories with dynamic form fields, 10 languages, 38 Tamil Nadu districts, Madurai-area towns, settings/thresholds, 3 poster templates.
- Auth: signup (pending status, privacy consent), email confirmation (bilingual `token_hash` templates), login (login tracking), forgot/reset password, logout, broken-session recovery, proxy session refresh, staff 12 h session limit, 15-min re-auth helper for sensitive actions.
- Pages: landing (hero, about, kinds of help, live upcoming requests, how it works, stories, CTA, contact), opportunities list + public detail, privacy, terms, login, signup, forgot/reset, dashboard (account state), onboarding placeholder, admin gate, 404, error boundary, offline.
- PWA: manifest, icons, privacy-safe service worker with push handlers, offline banner.
- Security headers + CSP.

**Verified**
- `pnpm typecheck`, `pnpm lint`, `pnpm build` — clean.
- `pnpm test` — 22 unit tests (redirect safety, session rules, validation, error mapping, translation parity).
- `pnpm db:test` — 22 pgTAP tests (anon/volunteer/verifier/super-admin; self-promotion, staff-role assignment, last-super-admin removal, private data visibility, flags invisibility).
- Manual in browser (mobile 375 px + desktop, EN/TA, dark): signup → confirmation email → login → onboarding; forgot → reset link → reset page; super admin reaches /admin; volunteer status pending.

**Known gaps / follow-ups from Phase 1**
- CSP still allows inline scripts (nonce CSP planned for Phase 7).
- Landing "stories" are illustrative copy — replace with real, consented stories.
- `/opportunities` has no filters yet (Phase 3).

## Phase 2 — User management ✅

**Built**
- Migration `20261214000100_phase2_user_management.sql`: `save_my_volunteer_profile` (atomic), `search_users` (server-side filters: text, status, role, staff, tags AND/OR, languages, districts incl. towns, categories, engagement, verification; sort; pagination; phone only with contact permission; LIKE wildcards escaped), `admin_user_stats`, `set_role_permissions`, `review_document`, upload trigger, `tag_usage` view.
- Volunteer onboarding (`/onboarding`): choose typing or speaking; 5 short steps + review; each step validated with Zod and saved to `onboarding_drafts` ("save and finish later", resume where you left off); sticky actions on phones; focus moves to each step heading.
- Voice onboarding: Web Speech API (`ta-IN` / `en-IN`), questions read aloud in the chosen language, big mic, live transcript, editable answer, answer again / skip / back, type-instead box, friendly messages for blocked mic / no speech / unsupported browsers. Parsers for names, phone numbers (digits, English and Tamil number words, "double/triple"), districts, help types, languages and days — unit-tested. Results land in the normal wizard for review; nothing is saved without review.
- Profile editing (`/profile`), optional photo (private `avatars` bucket, signed URLs), optional address proof (private `documents` bucket, ≤5 MB PDF/JPG/PNG/WebP, no Aadhaar number requested), privacy toggles.
- Settings (`/settings`): language, theme, larger text, notification channels and topics.
- Admin area (`/admin`) with permission-aware sidebar/drawer: overview stats + one-tap approvals; users list (filters, table on desktop / cards on phone, pagination); user detail (volunteer details, activity, pause/archive/restore with reason and history, archive impact counts, roles with district scope, tags, documents); admins & staff view; roles & permission matrix (create/delete custom roles, Tamil labels for all permissions); tags (create/edit/delete with impact count, link to filtered users); locations (add towns in EN/TA, activate/deactivate); document verification queue (60-second signed links, every open logged).
- Password re-confirmation dialog for sensitive admin actions (`useAdminAction`), retrying the action after confirmation.
- All new UI in English and Tamil.

**Verified**
- typecheck, lint, production build clean; 38 unit tests; 36 pgTAP tests (14 new).
- Browser (mobile, Tamil voice path): voice answers → wizard prefilled (Tamil number words → `9876543211`, மதுரை → Madurai, சனி ஞாயிறு → Sat/Sun) → finish → DB rows correct, draft removed.
- Browser (desktop, admin): approve volunteer, create tag, assign Madurai-scoped Regional Coordinator role (audit rows written), pause account with history, roles matrix, filtered users list.

**Not yet verified in a browser**
- File uploads (photo / address proof) and the document review buttons — the automated browser can't use a file picker. Server and storage policies are in place; please try one upload manually.
- The password re-confirmation dialog appearing (needs a sign-in older than 15 minutes); the timing rule is unit-tested.
- Real microphone speech recognition (tested with typed transcripts; needs a phone test in Tamil and English).

**Known gaps / follow-ups**
- Engagement level is not computed yet (scheduled job, Phase 6) — all users show "New".
- Users CSV export → Phase 6 (`reports.export`).
- Category management screen (categories are seeded and editable in the DB) → Phase 3 with the request form.
- Document retention purge job (uses `retain_until`) → Phase 4 scheduled jobs.

## Phase 3 — Assistance requests ✅

**Built**
- Migration `20261215000100_phase3_requests.sql`: `save_request` (atomic; dates with interest are cancelled, never deleted; private details only written by people allowed to see them), `request_publish_problems`, `set_request_status` (publish/unpublish/cancel/archive/restore + audit), `duplicate_request`, `find_similar_requests`, `ai_usage` + `consume_ai_quota` (per-user/day + total/day), `request_open_spots`, `search_public_requests`.
- Request editor (`/admin/requests/new`, `/[id]/edit`): category cards, dynamic per-category fields, multi-date rows (per-day subject/language/time/volunteers), copy day, repeat weekly, place, volunteer needs, private section, duplicate warning.
- Quick import: paste WhatsApp text / dictate (ta/en) / attach screenshot or PDF → Gemini (server-only, quota-limited, Zod-validated) or the built-in rule-based reader (TypeScript port of v1) → pre-fills the form; never auto-saves or publishes.
- Admin requests list (status tabs, search, pagination), detail page with exact volunteer preview, publish checklist dialog, lifecycle actions, history, private details panel, share buttons.
- Poster designer (client-side canvas): 3 layouts, colours, pattern, text size, fields, EN/TA/both, square/story/A4, QR code, PNG/PDF download (dependency-free PDF writer), native share; per-request settings and template updates (`posters.manage`).
- Public discovery: filters (kind, district, language, dates, urgent, search), open-spot counts, detail page with share tracking and coordinator WhatsApp link.
- Category ("kinds of help") management screen.

**Verified**: typecheck, lint, 61 unit tests, 51 pgTAP tests. Browser: WhatsApp example → form filled correctly (no AI) → saved → published → poster renders Tamil correctly → filtered public listing.

**Final checks (done)**: production build clean; full `db reset` replays all 9 migrations; 51 pgTAP + 62 unit tests pass. Phone-size browser checks: Tamil travel message → district / journey / needs / phone / time filled → saved → edited (same date row kept, private details kept) → detail page; categories editor.
Parser improvements from testing: Tamil district names (incl. case endings), first-mentioned district wins, Tamil journeys ("X இருந்து Yக்கு"), Tamil disability terms.

**Not verified yet**: Gemini path (needs `GEMINI_API_KEY`); actual PNG/PDF file downloads on a phone (PDF writer is unit-tested); request notifications on publish (Phase 5).

**Local dev note**: analytics/vector and edge-runtime containers are disabled in `supabase/config.jsonc` (not used; saves ~0.9 GB RAM). Stop everything with `pnpm supabase stop` when not developing.

## Phase 4 — Volunteer workflow ✅

**Built**
- Migration `20261216000100_phase4_volunteer_workflow.sql` (see DATABASE_SCHEMA.md): race-safe allocation, interests per date, kind "not selected" handling that keeps volunteers in the pool, withdrawals with late-withdrawal urgent alerts, outside assignments, completion confirmation, matching suggestions with reliability, contact sharing only after acceptance, `run_lifecycle` every 30 min via pg_cron.
- Volunteer: "I'd love to help" on the request page (choose dates, friendly reminder, optional message), update dates, withdraw; dashboard with assignments (accept / decline / "I can't come anymore", contact on the day after accepting), offers waiting, helped-count badge.
- Coordinator: Volunteers & allocation page per request (date tabs with fill status, assigned list, approve/keep withdrawal requests, remove, outside-platform assignments, suggested volunteers with match + reliability, allocate / add backup), completion panel (completed with no-shows + people helped, or not completed with reason), alerts on the admin overview.

**Verified**: typecheck, lint, build; 62 unit + 71 pgTAP tests (20 new: over-allocation blocked, double allocation blocked, backups, contact only after accepting, withdrawal alert, lifecycle move, reason required…). Browser: volunteer offers on phone → coordinator allocates → volunteer accepts (contact appears) → asks to withdraw → coordinator alert + notification.

**Fixed during testing**: ID validation too strict for non-RFC UUIDs (switched to `z.guid()`); allocation page jumped to another date after an action; wrong empty-state wording.

**Not yet verified in a browser**: approving/declining a withdrawal, outside assignments, completion panel (all covered by database tests).

## Phase 5 — Communication ✅

**Built**
- Migration `20261217000100_phase5_communication.sql` (see DATABASE_SCHEMA.md).
- Notification centre (`/notifications`) + header bell with live unread count; every notification type written in English and Tamil from templates (rendered in each person's language, never stored as fixed text).
- Delivery: dispatcher (claims each row once, per-type channel rules + preferences, daily email budget), email providers Brevo / Resend / Mailpit (local) / console, Web Push (VAPID, dead subscriptions revoked), delivery logs, email-failure alerts, provider webhook, cron safety net every minute.
- Comments on request pages: threads, replies, @mentions with suggestions, edit/delete, phone numbers and emails hidden automatically, coordinator badge.
- Messaging: volunteers write to the coordinators' shared inbox; staff can message any person; live updates.
- Notification check (Dec 2026): home page, volunteer dashboard and admin overview show a reminder that names what stops this person's notifications (off, blocked, iPhone not on the Home Screen, old iOS, inside another app, switched-off topics, no phone connected), with steps per phone in Settings. Lost connections are repaired silently; logging out disconnects the phone. Rules in `lib/push/device.ts`, tested in `tests/unit/push-device.test.ts`.
- Public feedback (Dec 2026): staff with `feedback.manage` (Admin, Communication Manager) post it on people's behalf at `/admin/feedback`, with a required consent tick. Three show on the home page, the rest at `/stories` (9 per page, no login). Replaced the sample stories. Table `feedback`, migration `20261222000100`, tests `feedback.test.sql`.
- Announcements (`/admin/announcements`): audience filters, recipient preview, in-app + email + push, friendly template, history, password re-check, duplicate-send guard. "Notify volunteers nearby" on published requests.
- Reminders the day before and 2 hours before an assignment.
- Settings → Phone notifications (permission only on tap, test send, turn off), iPhone Add-to-Home-Screen guide, Android install button.

**Verified**: typecheck, lint, production build; 70 unit + 87 pgTAP tests (16 new: masking, mentions, private-conversation access, announcement audience and duplicate guard, matching, reminders…). Browser (phone size, Tamil): notify nearby → in-app notification in Tamil + email in Mailpit; comment with a phone number → masked, coordinator gets a mention; conversation with coordinators → reply arrives live.

**Fixed during testing**: `web-push` import (no default export in v4); CSP blocked the local `ws://` realtime socket; live updates silently missing (channels joined before the login session loaded → now `subscribeToChanges()` waits for it, unique channel names); phone masking missed "98765 43210".

**Not yet verified**: real phone push (this test browser blocks notifications — please try Settings → Phone notifications on Android and on an iPhone from the Home Screen); Brevo delivery webhook in production (password reset and announcement emails were received on the live site, Dec 2026); announcement composer end-to-end in a browser (covered by database tests).

## Phase 6 — Analytics & engagement ✅

**Built**
- Migration `20261218000100_phase6_analytics.sql` (see DATABASE_SCHEMA.md).
- Activity tracking: every meaningful action is recorded (offers, withdrawals, accept/decline, comments, messages, profile updates, shares, completions); visits are tracked in the proxy at most once per 15 minutes per browser, separate from logins and from contribution.
- Engagement levels (new / active / engaged / low engagement / inactive / archived) recalculated nightly from Super-Admin-editable thresholds (`/admin/settings`, with a plain-language explanation of each level); weekly "inactive volunteers" alert.
- `/admin/analytics`: period / district / kind filters; needs-attention list ("Scribe needed in Madurai in 2 days — only 1 of 3 places filled"); people, requests, volunteering; visiting vs helping shown separately; 6-month trend (small charts + table view); by kind and by district. District-scoped admins only see their districts.
- `/admin/engagement`: quick groups (active, inactive, recently joined, never offered, help regularly, repeated withdrawals, accepted, completed, archived), filters (level, languages, kinds, tags AND/OR, districts), sorting, paging, cards on phones / table on desktop, CSV download (password re-check, audited, formula-safe, Tamil-safe), "Recalculate now".
- Suspicious-user flags: flag from a person's page, private details, review (open → under review → cleared / confirmed with a required note), `/admin/flags` with an open-count badge; never changes status or eligibility; invisible to the person.
- Admin overview: "Today's work" (upcoming, published this week, still need volunteers, offers waiting, urgent, awaiting completion check).
- Volunteer dashboard: shortcuts (notifications with unread count, messages, phone notifications, profile), "Requests for you" (near you / matches your skills / urgent), past contributions with thanks, profile-completeness meter.
- Archive dialog also shows requests created by the person.

**Verified**: lint, typecheck, production build; 75 unit tests (CSV injection, filter parsing, date ranges) + 109 pgTAP tests (22 new: classification for each level, configurable thresholds, permission checks, district scoping, flags never change status and are invisible to the person, matching). Browser (Tamil): analytics with the needs-attention card, engagement report, CSV export (audit row written), flagging a volunteer; volunteer dashboard on a phone.

**Fixed during testing**: analytics place name stayed English in Tamil; requests published in the period but scheduled later were missing from the charts; "allocated" counted by job date instead of allocation date; filter row too cramped at tablet widths.

**Not yet verified**: threshold settings save + recalculation in a browser (database function tested); flag review dialog in a browser (database function tested).

## Phase 7 — Polish & production readiness ✅ (not yet committed)

**Built / fixed**
- **Security:** nonce-based Content Security Policy per request (no `'unsafe-inline'`/`'unsafe-eval'` for scripts in production); Postgres rate limits enforced by triggers on comments, messages, conversations, offers, flags, push subscriptions, shares, activity and exports (migration `20261219000100_phase7_hardening.sql`); friendly "please wait" errors; `pnpm audit` clean.
- **Accessibility:** axe-core audit of ~25 pages (public, volunteer, admin; EN/TA; light/dark) — fixed toast contrast, unlabeled file input, nested main landmark; theme-aware toasts. Reflow at 320 px (200% zoom) with Tamil + Easy view — fixed long Tamil headings, non-wrapping button rows, toggle labels, selects. "Larger text" became **Easy view** (bigger text/buttons, more spacing, underlined links, larger checkboxes, no animation/decoration).
- **Error handling:** bilingual `global-error` (works even when the layout fails), error pages use `retry()` (re-fetches), admin loading screen, real 404 status for missing pages.
- **Performance:** index review — added indexes for requests by creator, share events, open flags, completion dates.
- **Docs:** SECURITY (CSP, rate-limit table, review), DEPLOYMENT (production readiness checklist, backups), PWA_SETUP, README (accessibility, production preview).

**Verified**: lint, typecheck, production build; 78 unit + 114 pgTAP tests on a freshly reset database; browser audits above; nonce CSP in the dev server (all framework scripts carry the nonce, no violations, language switch works).

**Not yet verified**: production-server run (strict CSP without dev allowances, service worker install, offline page) — needs the `prod` preview approved on the computer; real phone push; Lighthouse scores; screen-reader pass with TalkBack/VoiceOver in Tamil (recommended before launch, with a real user).

## After Phase 7 — small changes

- Admins and staff land on `/admin` after login (volunteers on `/dashboard` / onboarding).
- "← Back" button on messages, notifications, settings, profile and admin pages (returns to the previous in-app page, otherwise to a sensible parent).
- Volunteer sign-up no longer needs email confirmation (`enable_confirmations: false`); accounts still wait for coordinator approval. Production: turn off *Confirm email* in Supabase.
- `.nvmrc` pins Node 24, the same version Vercel uses (Supabase's library is dropping Node 20).
- Removed the "Confirm it's you" password re-check from admin actions (staff sessions still end after 12 hours; actions stay permission-checked and audited).
- Volunteer onboarding is one short page; Kinds of help has an "All of these" checkbox; admin sidebar scrolls; Users & volunteers page redesigned (status tabs, compact filters, removable filter chips, clickable rows).

## Next steps (after Phase 7)

- Hosted Supabase project + production deployment (follow DEPLOYMENT.md checklist).
- Own email domain for Brevo (live with a verified Gmail sender, which may land in spam); Gemini key for AI reading.
- Optional: migrate v1 volunteers/requests.
- Real-user testing with volunteers and coordinators (Tamil, elderly users, screen readers).

## Environment / credentials status

| Item | Status |
|---|---|
| Local Supabase (Docker) | Working (`pnpm db:start`) |
| Hosted Supabase project | **Needed** — URL, anon key, service-role key, DB password (for `supabase db push`) |
| Gemini API key | Needed in Phase 3 |
| Cloudflare R2 | Needed in Phase 3 (posters) — account id, access key, secret, bucket, public URL |
| Email provider | Local: Mailpit. Production: Brevo, working with a verified Gmail sender (also used as Supabase SMTP); own domain recommended |
| VAPID keys | Local keys in `.env.local`; generate new ones for production |

## Open questions for the trust

- Hosting: Vercel Hobby is "non-commercial personal use" — OK for the trust, or use Netlify/Cloudflare?
- Migrate v1 volunteers and requests from the v1 Supabase project? (Needs a one-off script; v1 volunteers had no email/password.)
- Sending domain for emails (e.g. `agathirantrust.org`) — needed for good deliverability.
