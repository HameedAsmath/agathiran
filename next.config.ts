import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseHost = supabaseUrl ? new URL(supabaseUrl).host : "";
// Local Supabase runs on plain http, so realtime uses ws:// there; production is always https/wss.
const supabaseInsecure = supabaseUrl.startsWith("http://");
const supabaseConnect = supabaseHost
  ? supabaseInsecure
    ? `http://${supabaseHost} ws://${supabaseHost}`
    : `https://${supabaseHost} wss://${supabaseHost}`
  : "";
const r2PublicHost = process.env.NEXT_PUBLIC_R2_PUBLIC_URL
  ? new URL(process.env.NEXT_PUBLIC_R2_PUBLIC_URL).host
  : "";

/**
 * Content Security Policy.
 * - 'unsafe-inline' for styles is required by next-themes / Framer Motion inline styles.
 * - Scripts: Next.js injects inline bootstrap scripts; we allow 'unsafe-inline' only for
 *   scripts in this initial version. A nonce-based CSP is tracked in SECURITY.md.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabaseHost ? `https://${supabaseHost}` : ""} ${r2PublicHost ? `https://${r2PublicHost}` : ""}`.trim(),
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseConnect}`.trim(),
  "media-src 'self' blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // microphone=(self) is needed for voice onboarding / dictation.
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self), payment=()" },
];

const nextConfig: NextConfig = {
  // Cache Components is intentionally off: nearly every screen is per-user (Supabase
  // session cookie + locale cookie). See ARCHITECTURE.md → "Rendering & caching".
  cacheComponents: false,
  poweredByHeader: false,
  experimental: {
    // Request screenshots/PDFs (≤ 4 MB) are sent to a Server Action for reading.
    serverActions: { bodySizeLimit: "5mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
