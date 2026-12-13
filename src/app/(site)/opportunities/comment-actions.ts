"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/actions/result";
import { triggerDispatch } from "@/lib/notify/trigger";

const postSchema = z.object({
  requestId: z.guid(),
  slug: z.string().regex(/^[a-z0-9]{6,20}$/),
  body: z.string().trim().min(1).max(2000),
  parentId: z.guid().nullable().optional(),
  mentions: z.array(z.guid()).max(10).default([]),
});

export async function postCommentAction(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const p = postSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "commentInvalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("post_comment", {
    p_request: p.data.requestId,
    p_body: p.data.body,
    p_parent: p.data.parentId ?? undefined,
    p_mentions: p.data.mentions,
  });
  if (error) return { ok: false, error: error.code === "RL429" ? "rateLimited" : error.code === "42501" ? "wf_not_active" : error.message === "not_open" ? "wf_not_open" : "generic" };
  triggerDispatch();
  revalidatePath(`/opportunities/${p.data.slug}`);
  return { ok: true };
}

export async function editCommentAction(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const p = z.object({ id: z.guid(), slug: z.string().regex(/^[a-z0-9]{6,20}$/), body: z.string().trim().max(2000).optional(), remove: z.boolean().default(false) }).safeParse(input);
  if (!p.success) return { ok: false, error: "commentInvalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("edit_comment", { p_comment: p.data.id, p_body: p.data.body ?? undefined, p_delete: p.data.remove });
  if (error) return { ok: false, error: error.code === "RL429" ? "rateLimited" : error.code === "42501" ? "notAllowed" : "generic" };
  revalidatePath(`/opportunities/${p.data.slug}`);
  return { ok: true };
}

/** @mention suggestions: active members by first name (no contact details). */
export async function searchMembersAction(q: string): Promise<Array<{ id: string; name: string; staff: boolean }>> {
  const user = await getCurrentUser();
  if (!user || user.status !== "active") return [];
  const term = q.trim().slice(0, 40);
  if (term.length < 1) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("member_directory")
    .select("id, display_name, is_staff")
    .ilike("display_name", `${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`)
    .neq("id", user.id)
    .limit(8);
  return (data ?? []).map((m) => ({ id: m.id ?? "", name: m.display_name ?? "", staff: Boolean(m.is_staff) }));
}
