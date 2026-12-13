/**
 * Content Security Policy, built per request in the proxy.
 *
 * Scripts: only our own files plus inline scripts carrying this request's nonce
 * ('strict-dynamic' lets those load their chunks). No 'unsafe-inline' for scripts.
 * Styles keep 'unsafe-inline': inline style *attributes* (progress bars, Radix, Framer
 * Motion) cannot carry a nonce, and style injection is far lower risk than scripts.
 */
export function buildCsp({
  nonce,
  isDev,
  supabaseUrl,
  r2PublicUrl,
}: {
  nonce: string;
  isDev: boolean;
  supabaseUrl?: string;
  r2PublicUrl?: string;
}): string {
  const supabase = safeUrl(supabaseUrl);
  const r2 = safeUrl(r2PublicUrl);
  const insecure = supabase?.protocol === "http:";
  const supabaseConnect = supabase
    ? insecure
      ? `http://${supabase.host} ws://${supabase.host}`
      : `https://${supabase.host} wss://${supabase.host}`
    : "";
  const supabaseImg = supabase ? `${supabase.protocol}//${supabase.host}` : "";

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabaseImg} ${r2 ? `https://${r2.host}` : ""}`.replace(/\s+/g, " ").trim(),
    "font-src 'self' data:",
    `connect-src 'self' ${supabaseConnect}`.trim(),
    "media-src 'self' blob:",
    "worker-src 'self'",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(isDev || insecure ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** 128-bit random nonce, base64. */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function safeUrl(u: string | undefined): URL | null {
  if (!u) return null;
  try {
    return new URL(u);
  } catch {
    return null;
  }
}
