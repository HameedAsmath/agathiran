/**
 * Uniform result type for Server Actions. Errors are translation keys,
 * never raw database / provider messages.
 */
export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string; redirectTo?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function fieldErrorsFrom(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

/** Maps Supabase Auth error codes to keys in the "errors" namespace. */
export function authErrorKey(error: { code?: string; status?: number; message?: string } | null): string {
  switch (error?.code) {
    case "invalid_credentials":
      return "invalidCredentials";
    case "email_not_confirmed":
      return "emailNotConfirmed";
    case "user_already_exists":
    case "email_exists":
      return "emailTaken";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "rateLimited";
    case "weak_password":
      return "weakPassword";
    default:
      if (error?.status === 429) return "rateLimited";
      return "generic";
  }
}
