# Security & privacy

## Threat model (summary)

| Risk | Mitigation |
|---|---|
| Privilege escalation (user makes themselves admin) | RLS + triggers + column grants; tested with pgTAP (`pnpm db:test`) |
| Volunteers seeing beneficiaries' private data | `request_private_details` is a separate table readable only with `requests.view_private` |
| Volunteers seeing each other's phone numbers | Contact data only in `volunteer_profiles` (owner + `volunteers.view_contact`); others see `member_directory` (first name + optional photo) |
| Identity documents leaking | Private `documents` bucket, path-scoped policies, short-lived signed URLs (Phase 2), access logged in `document_access_logs`, retention via `retain_until` + `documents.retention_days` |
| Service-role key exposure | Only in `src/lib/supabase/admin.ts` / `env.server.ts`, both `import "server-only"` (build fails if imported client-side) |
| Open redirects | `safeNextPath()` (unit-tested) for every `next` parameter |
| Account enumeration | Forgot-password shows the same response whether or not the email exists. Sign-up says "this email already has an account" — an accepted trade-off since email confirmation is off (Dec 2026) |
| Fake or mistyped sign-up emails | No email confirmation for volunteers, so a typo isn't caught at sign-up; every new account stays **pending** until a coordinator approves it, and sign-ups are limited by Supabase Auth rate limits. A mistyped email can't receive password resets — a Super Admin can correct it in the Supabase dashboard (Authentication → Users) |
| Email-link Host-header injection | Links are built from `NEXT_PUBLIC_SITE_URL`, never the request Host |
| XSS | React escaping; no `dangerouslySetInnerHTML`; CSP; notification `link_path` constrained to internal paths by a CHECK constraint; service worker only opens same-origin paths |
| CSRF | Server Actions are POST-only with Origin checks built into Next.js; auth cookies are `SameSite=Lax` |
| Clickjacking | `X-Frame-Options: DENY`, `frame-ancestors 'none'` |
| Audit tampering | `audit_logs` append-only (trigger) and insert-only from triggers/server |
| Raw errors shown to users | Server Actions return translation keys; error boundary shows only friendly text |
| Offline "fake success" | Service worker never intercepts non-GET requests; offline banner explains state |
| Cached personal data | Service worker caches only `/_next/static/*`, icons and `/offline` |

## Headers

- **Content-Security-Policy** — built per request in `src/proxy.ts` (`src/lib/security/csp.ts`): a fresh 128-bit nonce, `script-src 'self' 'nonce-…' 'strict-dynamic'` (no `'unsafe-inline'`, no `'unsafe-eval'` in production), `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, `connect-src` limited to the app and Supabase (`wss://` for Realtime), `upgrade-insecure-requests`. Next.js tags its own scripts with the nonce; `next-themes` receives it through `Providers`. Styles keep `'unsafe-inline'` because inline style *attributes* (progress bars, Radix, Framer Motion) cannot carry a nonce — style injection is far lower risk than script injection.
- **Static headers** (`next.config.ts`): HSTS (2 years, preload), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (microphone for self only — voice onboarding), `X-Frame-Options: DENY`, `poweredByHeader: false`.
- Every page is rendered per request (needed for the nonce). Missing pages answer a real **404** (no streaming loading screen on public pages, which would turn 404s into 200s).

## Rate limiting

Postgres-backed, enforced by **triggers** (`20261219000100_phase7_hardening.sql`), so the limits apply to every path — Server Actions, RPCs and direct REST calls alike. Counters live in `private.rate_limits` (not reachable through the API) and are cleaned up nightly. Super Admins and scheduled jobs are never limited. Errors surface as `errors.rateLimited` ("Too many attempts. Please wait a minute and try again.").

| What | Limit |
|---|---|
| Comments | 20 per 10 minutes |
| Messages | 60 per 10 minutes |
| New conversations | 10 per hour |
| Offers to help (create/update) | 40 per hour |
| Suspicious-user flags | 30 per hour |
| Phone-notification subscriptions | 10 per hour |
| Request shares | 60 per hour |
| Activity events | 400 per hour |
| CSV exports | 20 per hour (audited) |
| AI reading (Gemini) | daily per-user and total quotas (`ai.daily_limit_*`) |
| Sign-in, sign-up, password emails | Supabase Auth limits — tune in Dashboard → Auth → Rate Limits |

In-memory limiters are deliberately not used: serverless instances don't share memory.

## Security review (Phase 7)

- `pnpm audit --prod`: no known vulnerabilities (December 2026).
- Every `"use server"` action checks the session/permission on the server (`requireUser` / `requirePermission` / `guarded`) and validates input with Zod. The "confirm your password" step for sensitive admin actions was **removed (Dec 2026)** at the trust's request; staff sessions still expire after 12 hours, and role changes, archives, flags and exports are written to `audit_logs`.
- Server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `VAPID_PRIVATE_KEY`, `BREVO_API_KEY`, `RESEND_API_KEY`, `CRON_SECRET`, `EMAIL_WEBHOOK_SECRET`, `R2_*`) are read only in `import "server-only"` modules and never use the `NEXT_PUBLIC_` prefix.
- Job and webhook endpoints use constant-time secret comparison (`timingSafeEqual`).
- CSV exports neutralise spreadsheet formulas (`=`, `+`, `-`, `@`) and include emails only with `volunteers.view_contact`.
- Error pages never show raw errors; the root `global-error` page is bilingual and works even if the layout fails.

## Privacy principles

- Collect the minimum. No Aadhaar numbers; address proof is optional and alternatives are allowed.
- Public posters never contain private information (poster generator reads only public request fields).
- Suspicious-user flags are invisible to the flagged user and never change status or eligibility automatically.
- Users can request deletion; archived users keep history but can be restored.

## Secrets

All secrets live in environment variables (`.env.example` lists them, no values). `.env*` files are git-ignored (except `.env.example`). Never paste production keys into chat, issues or commits.

## Reporting

Report vulnerabilities privately to the trust's coordinator email (see Settings → contact.email).
