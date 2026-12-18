import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppClaims } from "./claims";
import type { PermissionKey } from "./permissions";

/**
 * Data Access Layer for identity. Every server page / action gets the user
 * through these helpers — never from client-supplied IDs.
 */

export type CurrentUser = {
  id: string;
  email: string | null;
  fullName: string;
  locale: "en" | "ta";
  status: "pending" | "active" | "disabled" | "archived";
  onboardingDone: boolean;
  isStaff: boolean;
  isSuperAdmin: boolean;
  roles: string[];
  /** Role names for display (English / Tamil), e.g. for role tags in the header. */
  roleNames: Array<{ key: string; name: string; name_ta: string | null }>;
  permissions: Set<PermissionKey>;
  claims: AppClaims;
};

export class AuthorizationError extends Error {
  constructor(public readonly code: "unauthenticated" | "forbidden" | "reauth_required" | "inactive") {
    super(code);
    this.name = "AuthorizationError";
  }
}

/** Current user (verified JWT + fresh DB lookup), memoised per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;
  const claims = data.claims as AppClaims;

  const [{ data: profile }, { data: perms }, { data: roleRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, preferred_locale, account_status, onboarding_done_at")
      .eq("id", claims.sub)
      .maybeSingle(),
    supabase.rpc("my_permissions"),
    supabase.from("user_roles").select("roles(key, is_staff, name, name_ta)").eq("user_id", claims.sub),
  ]);

  if (!profile) return null;

  const roles = (roleRows ?? [])
    .map((r) => r.roles)
    .filter((r): r is { key: string; is_staff: boolean; name: string; name_ta: string | null } => Boolean(r));

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    locale: profile.preferred_locale === "ta" ? "ta" : "en",
    status: profile.account_status,
    onboardingDone: Boolean(profile.onboarding_done_at),
    isStaff: profile.account_status === "active" && roles.some((r) => r.is_staff),
    isSuperAdmin: profile.account_status === "active" && roles.some((r) => r.key === "super_admin"),
    roles: roles.map((r) => r.key),
    roleNames: Array.from(new Map(roles.map((r) => [r.key, { key: r.key, name: r.name, name_ta: r.name_ta }])).values()),
    permissions: new Set((perms ?? []).map((p) => p.permission_key as PermissionKey)),
    claims,
  };
});

/** For pages: redirect to login when signed out. */
export async function requireUser(nextPath?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    // A valid token without a profile (deleted account) must be cleared, otherwise
    // the proxy would bounce /login → /dashboard → /login forever.
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims) redirect("/auth/signout");
    redirect(`/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
  }
  return user;
}

/** For pages under /admin: must be active staff. */
export async function requireStaff(nextPath = "/admin"): Promise<CurrentUser> {
  const user = await requireUser(nextPath);
  if (!user.isStaff) redirect("/dashboard");
  return user;
}

export function can(user: CurrentUser | null, permission: PermissionKey): boolean {
  if (!user || user.status !== "active") return false;
  return user.isSuperAdmin || user.permissions.has(permission);
}

/**
 * For Server Actions / Route Handlers: throws instead of redirecting.
 * (Admin actions no longer ask for the password again — decision Dec 2026. Staff
 * sessions still end after 12 hours; every action is permission-checked and audited.)
 */
export async function requirePermission(permission: PermissionKey): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthorizationError("unauthenticated");
  if (user.status !== "active") throw new AuthorizationError("inactive");
  if (!can(user, permission)) throw new AuthorizationError("forbidden");
  return user;
}
