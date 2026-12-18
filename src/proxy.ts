import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isStaffSessionExpired, STAFF_SESSION_MAX_HOURS, type AppClaims } from "@/lib/auth/claims";
import { buildCsp, createNonce } from "@/lib/security/csp";

/**
 * Proxy (formerly "middleware"):
 *  1. Refreshes the Supabase session cookie on every navigation (keeps volunteers signed in).
 *  2. Optimistic route protection — redirects signed-out users away from private areas.
 *  3. Enforces a shorter lifetime for staff sessions.
 *
 * This is NOT the authorization boundary. Pages, Server Actions and RLS re-check
 * permissions on every request.
 */

const PRIVATE_PREFIXES = ["/dashboard", "/onboarding", "/profile", "/admin", "/settings", "/messages", "/notifications"];
const AUTH_PAGES = ["/signup"];
const SEEN_COOKIE = "agt_seen"; // /login stays reachable so a broken session can always recover

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next({ request });

  // Per-request nonce CSP: Next.js reads it from the request header and tags its own scripts.
  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    supabaseUrl: url,
    r2PublicUrl: process.env.NEXT_PUBLIC_R2_PUBLIC_URL,
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const forward = () => {
    // Keep refreshed auth cookies in what the page sees.
    requestHeaders.set("cookie", request.headers.get("cookie") ?? "");
    const r = NextResponse.next({ request: { headers: requestHeaders } });
    r.headers.set("Content-Security-Policy", csp);
    return r;
  };
  let response = forward();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = forward();
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // getClaims() verifies the JWT (and refreshes it when needed). Do not put code
  // between client creation and this call.
  const { data } = await supabase.auth.getClaims();
  const claims = (data?.claims ?? null) as AppClaims | null;

  const path = request.nextUrl.pathname;
  const isPrivate = PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));

  if (!claims && isPrivate) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(login);
  }

  if (claims && isStaffSessionExpired(claims, STAFF_SESSION_MAX_HOURS) && path.startsWith("/admin")) {
    await supabase.auth.signOut({ scope: "local" });
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(path)}&reason=expired`;
    const redirect = NextResponse.redirect(login);
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }

  // Visit tracking ("last visit" / visits in 30 days), separate from logins and from
  // contribution. At most once per 15 minutes per browser; never for prefetches.
  const isPrefetch = request.headers.get("next-router-prefetch") === "1" || request.headers.get("purpose") === "prefetch";
  if (claims?.session_id && request.method === "GET" && !isPrefetch && !request.cookies.get(SEEN_COOKIE)) {
    await supabase.rpc("touch_session", {
      p_auth_session: claims.session_id,
      p_is_login: false,
      p_user_agent: request.headers.get("user-agent")?.slice(0, 400) ?? undefined,
      p_is_pwa: request.nextUrl.searchParams.get("source") === "pwa",
    });
    response.cookies.set(SEEN_COOKIE, "1", { maxAge: 15 * 60, httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" });
  }

  if (claims && AUTH_PAGES.includes(path)) {
    const home = request.nextUrl.clone();
    home.pathname = claims.app_staff ? "/admin" : "/dashboard";
    home.search = "";
    return NextResponse.redirect(home);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static files, images, the service worker and the manifest.
    "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
