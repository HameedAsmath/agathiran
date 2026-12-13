import "server-only";
import { AuthorizationError } from "@/lib/auth/session";
import type { ActionResult } from "./result";

/**
 * Wrap a privileged Server Action body: converts authorization failures and
 * Postgres permission errors into safe translation keys, never raw messages.
 */
export async function guarded<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AuthorizationError) {
      const map = { unauthenticated: "sessionExpired", inactive: "notAllowed", forbidden: "notAllowed", reauth_required: "reauthRequired" } as const;
      return { ok: false, error: map[e.code] };
    }
    // redirect()/notFound() throw special errors that must propagate.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error("Action failed", e instanceof Error ? e.name : "unknown");
    return { ok: false, error: "generic" };
  }
}

/** Map a PostgREST/Postgres error to a translation key. */
export function pgErrorKey(error: { code?: string } | null): string {
  switch (error?.code) {
    case "42501":
      return "notAllowed";
    case "23505":
      return "duplicate";
    case "P0002":
      return "notFound";
    case "RL429":
      return "rateLimited";
    default:
      return "generic";
  }
}
