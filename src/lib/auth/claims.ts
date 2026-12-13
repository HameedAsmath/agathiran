/**
 * Pure helpers for reading Supabase JWT claims. Kept framework-free so they can be
 * used in the proxy, in server code and in unit tests.
 */

export type AppClaims = {
  sub: string;
  session_id?: string;
  iat?: number;
  amr?: Array<{ method: string; timestamp: number }> | string[];
  app_status?: "pending" | "active" | "disabled" | "archived";
  app_staff?: boolean;
};

/** Unix seconds of the most recent interactive authentication (password, OTP, recovery). */
export function lastAuthenticatedAt(claims: AppClaims): number | null {
  if (!Array.isArray(claims.amr) || claims.amr.length === 0) return claims.iat ?? null;
  const stamps = claims.amr
    .map((entry) => (typeof entry === "object" && entry !== null ? entry.timestamp : NaN))
    .filter((n): n is number => Number.isFinite(n));
  return stamps.length ? Math.max(...stamps) : (claims.iat ?? null);
}

/** Staff sessions expire after `maxHours` since last sign-in (volunteers stay signed in). */
export function isStaffSessionExpired(claims: AppClaims, maxHours: number, nowSeconds = Date.now() / 1000): boolean {
  if (!claims.app_staff) return false;
  const at = lastAuthenticatedAt(claims);
  if (at === null) return true;
  return nowSeconds - at > maxHours * 3600;
}

/** Sensitive admin actions require a sign-in within `maxMinutes`. */
export function hasRecentAuth(claims: AppClaims, maxMinutes: number, nowSeconds = Date.now() / 1000): boolean {
  const at = lastAuthenticatedAt(claims);
  if (at === null) return false;
  return nowSeconds - at <= maxMinutes * 60;
}

export const STAFF_SESSION_MAX_HOURS = 12;
export const SENSITIVE_REAUTH_MINUTES = 15;
