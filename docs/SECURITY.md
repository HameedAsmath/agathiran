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
| Account enumeration | Signup and forgot-password show the same response whether or not the email exists |
| Email-link Host-header injection | Links are built from `NEXT_PUBLIC_SITE_URL`, never the request Host |
| XSS | React escaping; no `dangerouslySetInnerHTML`; CSP; notification `link_path` constrained to internal paths by a CHECK constraint; service worker only opens same-origin paths |
| CSRF | Server Actions are POST-only with Origin checks built into Next.js; auth cookies are `SameSite=Lax` |
| Clickjacking | `X-Frame-Options: DENY`, `frame-ancestors 'none'` |
| Audit tampering | `audit_logs` append-only (trigger) and insert-only from triggers/server |
| Raw errors shown to users | Server Actions return translation keys; error boundary shows only friendly text |
| Offline "fake success" | Service worker never intercepts non-GET requests; offline banner explains state |
| Cached personal data | Service worker caches only `/_next/static/*`, icons and `/offline` |

## Headers (next.config.ts)

CSP, HSTS (2 years, preload), `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (microphone allowed for self only — voice onboarding), `X-Frame-Options: DENY`, `poweredByHeader: false`.

**Known gap:** CSP allows `'unsafe-inline'` for scripts because Next.js injects inline bootstrap scripts. Moving to a nonce-based CSP (generated in `proxy.ts`) is planned for Phase 7.

## Rate limiting

- Auth endpoints: Supabase Auth's built-in limits (emails/hour, sign-in attempts) — tune in Dashboard → Auth → Rate Limits.
- App endpoints that cost money/quota (AI extraction, bulk messaging, uploads) will use a Postgres-backed limiter (Phase 3) — serverless instances don't share memory, so in-memory limiters are not reliable.

## Privacy principles

- Collect the minimum. No Aadhaar numbers; address proof is optional and alternatives are allowed.
- Public posters never contain private information (poster generator reads only public request fields).
- Suspicious-user flags are invisible to the flagged user and never change status or eligibility automatically.
- Users can request deletion; archived users keep history but can be restored.

## Secrets

All secrets live in environment variables (`.env.example` lists them, no values). `.env*` files are git-ignored (except `.env.example`). Never paste production keys into chat, issues or commits.

## Reporting

Report vulnerabilities privately to the trust's coordinator email (see Settings → contact.email).
