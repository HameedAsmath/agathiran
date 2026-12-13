"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/actions/result";
import { triggerDispatch } from "@/lib/notify/trigger";

function errKey(error: { code?: string; message?: string }) {
  if (error.code === "RL429") return "rateLimited";
  if (error.code === "42501") return error.message === "not_active" ? "wf_not_active" : "notAllowed";
  return "generic";
}

/** Volunteer → coordinators (support inbox), or staff → a specific member. */
export async function startConversationAction(withUserId: string | null, title?: string): Promise<ActionResult<{ id: string }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const target = withUserId ? z.guid().safeParse(withUserId) : null;
  if (target && !target.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_conversation", {
    p_with: target?.success ? target.data : undefined,
    p_title: title?.slice(0, 160) || undefined,
  });
  if (error || !data) return { ok: false, error: error ? errKey(error) : "generic" };
  return { ok: true, data: { id: data } };
}

export async function sendMessageAction(conversationId: string, body: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const p = z.object({ id: z.guid(), body: z.string().trim().min(1).max(4000) }).safeParse({ id: conversationId, body });
  if (!p.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_message", { p_conversation: p.data.id, p_body: p.data.body });
  if (error) return { ok: false, error: errKey(error) };
  triggerDispatch();
  revalidatePath("/messages");
  return { ok: true };
}

export async function markConversationReadAction(conversationId: string): Promise<void> {
  const user = await getCurrentUser();
  const id = z.guid().safeParse(conversationId);
  if (!user || !id.success) return;
  const supabase = await createClient();
  await supabase.rpc("mark_conversation_read", { p_conversation: id.data });
}
