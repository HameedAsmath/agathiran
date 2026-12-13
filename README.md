# Agathiran Trust — Volunteer & Disability Assistance Platform (v2)

> *Every Ability Deserves Opportunity* — connecting people with disabilities with volunteers for exams, reading, travel, audiobooks and everyday needs.

Bilingual (English / தமிழ்), accessible (WCAG 2.2 AA target), mobile-first, installable PWA.

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router, Turbopack), React 19, TypeScript strict |
| UI | Tailwind CSS v4, Radix primitives (shadcn-style components in `src/components/ui`), Lucide, Framer Motion |
| Forms | React Hook Form + Zod (same schemas on client and server) |
| i18n | next-intl, cookie-based locale (no URL prefix), `messages/en.json`, `messages/ta.json` |
| Data/Auth | Supabase (Postgres + RLS, Auth, Realtime, Storage) |
| Hosting | Any Node host for Next.js — see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |

## Quick start (local)

Requirements: Node 20+, pnpm, Docker (for local Supabase).

```bash
pnpm install
```

```bash
pnpm db:start          # starts local Supabase (Postgres, Auth, Mailpit…)
```

```bash
pnpm db:reset          # applies supabase/migrations + supabase/seed.sql
```

```bash
cp .env.example .env.local   # then paste the local keys printed by `pnpm supabase status`
```

```bash
pnpm dev
```

- App: http://localhost:3000
- Local emails (signup / reset links): http://127.0.0.1:54324 (Mailpit)
- Supabase Studio: http://127.0.0.1:54323

Create the first Super Admin with [`supabase/bootstrap_super_admin.sql`](supabase/bootstrap_super_admin.sql) (see [docs/RBAC_AND_PERMISSIONS.md](docs/RBAC_AND_PERMISSIONS.md)). There is intentionally no public route that grants admin rights.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest unit tests (`tests/unit`) |
| `pnpm db:test` | pgTAP security tests (`supabase/tests`) — privilege escalation, RLS |
| `pnpm db:types` | Regenerate `src/types/database.ts` from the local schema |
| `pnpm check` | typecheck + lint + unit tests |

To try the production build locally (service worker, strict security policy): `pnpm build && pnpm start -p 3002`.

## Accessibility

- Target: WCAG 2.2 AA. Every page passes an automated axe-core audit (WCAG 2.0–2.2 A/AA + best practice) in English and Tamil, light and dark (Phase 7).
- Pages reflow without sideways scrolling at 320 px wide (= 200% zoom), including Tamil and Easy view.
- **Easy view** (Display settings): larger text and buttons, more spacing, underlined links, larger checkboxes, no animations or decorative effects.
- Keyboard-first: visible focus rings, skip link, accessible dialogs (Radix), toasts announced politely, no hover-only functions, every voice flow has a typing alternative.

## Documentation

- [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md) — what's done, what's next (read this first when resuming)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- [docs/RBAC_AND_PERMISSIONS.md](docs/RBAC_AND_PERMISSIONS.md)
- [docs/SECURITY.md](docs/SECURITY.md)
- [docs/NOTIFICATIONS.md](docs/NOTIFICATIONS.md)
- [docs/PWA_SETUP.md](docs/PWA_SETUP.md)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [docs/FREE_TIER_LIMITS.md](docs/FREE_TIER_LIMITS.md)
