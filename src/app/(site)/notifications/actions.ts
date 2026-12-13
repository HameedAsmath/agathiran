"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/actions/result";

export async function markNotificationsReadAction(ids: string[] | null): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const parsed = z.array(z.guid()).max(200).nullable().safeParse(ids);
  if (!parsed.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read", { p_ids: parsed.data ?? undefined });
  if (error) return { ok: false, error: "generic" };
  revalidatePath("/notifications");
  return { ok: true };
}

export async function unreadCountAction(): Promise<number> {
  const user = await getCurrentUser();
  if (!user) return 0;
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null);
  return count ?? 0;
}
