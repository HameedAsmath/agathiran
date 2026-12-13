import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isStaffSessionExpired, STAFF_SESSION_MAX_HOURS, type AppClaims } from "@/lib/auth/claims";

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
const AUTH_PAGES = ["/signup"]; // /login stays reachable so a broken session can always recover

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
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

  if (claims && AUTH_PAGES.includes(path)) {
    const home = request.nextUrl.clone();
    home.pathname = "/dashboard";
    home.search = "";
    return NextResponse.redirect(home);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static files, images, the service worker and the manifest.
    "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|images/|offline|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
