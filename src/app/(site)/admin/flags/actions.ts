"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { guarded, pgErrorKey } from "@/lib/actions/guard";
import type { ActionResult } from "@/lib/actions/result";

const flagSchema = z.object({
  userId: z.guid(),
  reason: z.string().trim().min(3).max(200),
  message: z.string().trim().max(2000).optional(),
});

/** Private flag: never changes the person's status, visibility or allocation eligibility. */
export async function flagUserAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("flags.manage");
    const p = flagSchema.safeParse(input);
    if (!p.success) return { ok: false, error: "flagInvalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("flag_user", { p_user: p.data.userId, p_reason: p.data.reason, p_message: p.data.message || undefined });
    if (error) return { ok: false, error: error.message.includes("cannot_flag_self") ? "notAllowed" : pgErrorKey(error) };
    revalidatePath(`/admin/users/${p.data.userId}`);
    revalidatePath("/admin/flags");
    return { ok: true };
  });
}

const reviewSchema = z.object({
  flagId: z.guid(),
  status: z.enum(["open", "under_review", "cleared", "confirmed"]),
  note: z.string().trim().max(1000).optional(),
});

export async function reviewFlagAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("flags.manage");
    const p = reviewSchema.safeParse(input);
    if (!p.success) return { ok: false, error: "flagInvalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("review_flag", { p_flag: p.data.flagId, p_status: p.data.status, p_note: p.data.note || undefined });
    if (error) return { ok: false, error: error.message.includes("flag_note_required") ? "flagNoteRequired" : pgErrorKey(error) };
    revalidatePath("/admin/flags");
    revalidatePath("/admin/users/[id]", "page");
    return { ok: true };
  });
}
