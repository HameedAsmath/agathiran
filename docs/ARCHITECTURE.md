# Architecture

## Overview

```
Browser (mobile-first PWA, EN/TA)
   │  HTTPS
   ▼
Next.js 16 (single deployable)
   ├─ proxy.ts ............ session refresh, optimistic route guard, staff session expiry
   ├─ Server Components ... read data with the USER's Supabase session (RLS applies)
   ├─ Server Actions ...... mutations; Zod validation; permission check via DAL
   ├─ Route Handlers ...... auth callback, webhooks (email status), cron endpoints
   └─ public/sw.js ........ offline fallback + Web Push (no personal-data caching)
   │
   ▼
Supabase
   ├─ Postgres ... normalised schema, RLS on every table, SECURITY DEFINER RPCs
   ├─ Auth ....... email/password, confirmations, custom access-token hook
   ├─ Storage .... private buckets (documents, avatars, request-files)
   └─ Realtime ... messages / notifications (Phase 5)
Optional providers (behind interfaces, all replaceable):
   Gemini (AI extraction) · Brevo/Resend (email) · Web Push (VAPID) · Cloudflare R2 (public media)
```

No separate backend service: everything runs as Next.js server code + Postgres functions.

## Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| **Authorization lives in Postgres** (RLS + `has_permission()`) and is re-checked in server code | A bug in one layer can't leak data; RLS also protects Realtime and direct API access | Policies must be tested — see `supabase/tests` |
| **Privileged changes only through RPCs** (`approve_volunteer`, `assign_role`, `set_account_status`, later `allocate_volunteer`) | Multi-row consistency, row locks against race conditions, audit rows in the same transaction | More SQL to maintain |
| **Column-level grants** on `profiles`, `notifications`, `conversation_members` | Users can update their name but never their status/roles even with a crafted request | New editable columns must be granted explicitly |
| **Private beneficiary data in a separate table** (`request_private_details`) | Volunteers can read requests but physically can't select private columns | One extra join for staff |
| **Multi-date requests**: `requests` 1→N `request_dates`; interests & allocations are per date | A 5-day exam series is one request with 5 dates, each allocated independently | — |
| **Cache Components disabled** | Nearly every screen is per-user (session + locale cookies) | Public pages are server-rendered per request; acceptable at this scale |
| **Locale in a cookie, not the URL** | Shared WhatsApp links are identical for everyone; language follows the person | Search engines index one language (fine for this audience) |
| **Email links use `token_hash`** (custom templates) instead of PKCE `code` | Volunteers often open email on a different device; PKCE only works in the same browser | Templates must be pasted into the hosted Supabase dashboard |
| **Staff sessions shorter than volunteer sessions**, enforced in proxy from JWT `amr` timestamps + custom claim `app_staff` | Volunteers stay signed in; admins re-authenticate every 12 h and for sensitive actions within 15 min | Supabase's own time-box setting is a paid feature, so this is app-level |

## Folder layout

```
src/
  app/
    (site)/            public + signed-in pages with header/footer
    (auth)/            login, signup, forgot/reset password + auth Server Actions
    auth/callback      email link handler; auth/signout clears broken sessions
    actions/           shared Server Actions (preferences)
    offline/           page cached by the service worker
  components/
    ui/                design-system primitives (Button, Input, FormField, Sheet…)
    layout/ auth/ brand/ motion/ pwa/
  i18n/                next-intl config (cookie → Accept-Language → default)
  lib/
    auth/              claims helpers, permission keys, session DAL (requireUser/requirePermission)
    supabase/          server / browser / service-role clients
    validation/        Zod schemas shared by client and server
    actions/result.ts  ActionResult type + safe error mapping
    data/              server-side read models
messages/              en.json, ta.json (Tamil falls back to English per key)
supabase/
  migrations/          ordered SQL migrations
  seed.sql             reference data only (safe in production)
  tests/               pgTAP security tests
  templates/           bilingual auth email templates
  bootstrap_super_admin.sql
tests/unit/            Vitest
docs/
```

## Rendering & caching

`cacheComponents` is off. Pages read cookies, so they render per request. When public traffic grows, the landing/opportunities pages can be cached by moving locale into the URL or by caching the data layer (`unstable_cache`) — documented as a future optimisation.

## Error handling

- Server Actions return `ActionResult` with **translation keys**, never raw DB/provider messages (`authErrorKey`).
- `app/error.tsx` boundary logs only the digest and shows a friendly retry.
- Broken sessions (valid token, missing profile) are cleared by `/auth/signout` instead of looping.

## Request pipeline (Phase 7)

`src/proxy.ts` runs on every page request: it creates a per-request CSP nonce (`src/lib/security/csp.ts`), refreshes the Supabase session, records a visit at most every 15 minutes, applies optimistic route protection and the 12-hour staff session limit. Pages, Server Actions and RLS still re-check permissions — the proxy is not the authorization boundary. Database triggers enforce rate limits so they hold for every path into the data.
