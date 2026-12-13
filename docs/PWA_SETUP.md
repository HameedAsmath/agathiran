# PWA setup

## What's in place (Phase 1)

- `src/app/manifest.ts` → `/manifest.webmanifest` (name, theme colours, `standalone`, start URL `/dashboard?source=pwa`, shortcuts).
- Icons in `public/icons/` (any + maskable, 192/512, Apple touch icon 180, badge 96). Regenerate from `public/icons/icon.svg` with `rsvg-convert`.
- `public/sw.js` service worker:
  - precaches `/offline` and icons;
  - cache-first for `/_next/static/*` (immutable);
  - navigations are network-only with `/offline` fallback;
  - **never** caches personalised pages, API, auth or Supabase traffic;
  - never intercepts POST/PUT/DELETE (no fake success while offline);
  - `push` + `notificationclick` handlers (same-origin paths only).
- `ServiceWorkerRegistrar` registers it in production (set `NEXT_PUBLIC_ENABLE_SW_IN_DEV=true` to test in dev).
- `OfflineBanner` announces offline/online state (`role="status"`).
- `sw.js` is served with `Cache-Control: no-cache` so updates roll out promptly.

## Coming next

- Install prompt (`beforeinstallprompt`) for Android/desktop, shown only after meaningful engagement.
- iPhone install guide (Share → Add to Home Screen) with illustrations; notification enable step afterwards.
- Safe form-draft persistence (onboarding drafts in `onboarding_drafts`, plus local draft for request forms).

## Testing

1. `pnpm build && pnpm start`
2. Chrome DevTools → Application → Manifest / Service Workers.
3. Toggle "Offline" in the Network tab and navigate: the offline page appears; submitting a form shows an error, not success.
