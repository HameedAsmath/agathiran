"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { authErrorKey, type ActionResult } from "@/lib/actions/result";

/**
 * Re-authenticate with the current password. Signing in again refreshes the
 * JWT's `amr` timestamp, which unlocks sensitive admin actions for 15 minutes.
 */
export async function reauthenticateAction(password: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user?.email) return { ok: false, error: "sessionExpired" };
  const parsed = z.string().min(1).max(72).safeParse(password);
  if (!parsed.success) return { ok: false, error: "invalidCredentials" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data });
  if (error) return { ok: false, error: authErrorKey(error) };
  return { ok: true };
}
