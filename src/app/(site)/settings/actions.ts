"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/actions/result";

const prefsSchema = z.object({
  email_enabled: z.boolean(),
  push_enabled: z.boolean(),
  new_requests: z.boolean(),
  urgent_requests: z.boolean(),
  mentions: z.boolean(),
  direct_messages: z.boolean(),
  announcements: z.boolean(),
  reminders: z.boolean(),
});

export async function saveNotificationPrefsAction(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const parsed = prefsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("notification_preferences")
    .upsert({ user_id: user.id, ...parsed.data }, { onConflict: "user_id" });
  if (error) return { ok: false, error: "generic" };
  revalidatePath("/settings");
  return { ok: true };
}
