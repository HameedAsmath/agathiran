import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import type { Database } from "@/types/database";

/**
 * Service-role client. BYPASSES Row Level Security.
 *
 * Rules:
 *  - Only use AFTER the caller's permission has been verified on the server
 *    (see `requirePermission` in lib/auth/guards.ts).
 *  - Only for operations RLS cannot express (sending notifications to other users,
 *    background jobs, webhooks).
 *  - Never import from a Client Component (enforced by `server-only`).
 */
export function createAdminClient() {
  return createClient<Database>(publicEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
