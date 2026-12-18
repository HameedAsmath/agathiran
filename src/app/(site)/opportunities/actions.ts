"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/actions/result";
import { workflowErrorKey } from "@/lib/actions/workflow-errors";
import { triggerDispatch } from "@/lib/notify/trigger";

const schema = z.object({
  requestId: z.guid(),
  channel: z.enum(["native", "whatsapp", "copy_link"]),
});

/** Records that a signed-in user started a share. Silently ignores anything invalid. */
export async function recordShareAction(
  requestId: string,
  channel: string,
): Promise<void> {
  const user = await getCurrentUser();
  const parsed = schema.safeParse({ requestId, channel });
  if (!user || !parsed.success) return;
  const supabase = await createClient();
  await Promise.all([
    supabase
      .from("request_share_events")
      .insert({
        request_id: parsed.data.requestId,
        user_id: user.id,
        channel: parsed.data.channel,
      }),
    supabase
      .from("user_activity_events")
      .insert({
        user_id: user.id,
        event_type: "request_shared",
        request_id: parsed.data.requestId,
      }),
  ]);
}

const interestSchema = z.object({
  requestId: z.guid(),
  dateIds: z.array(z.guid()).min(1, { message: "no_dates" }).max(60),
  message: z.string().trim().max(500).optional(),
});

export async function expressInterestAction(
  input: unknown,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const parsed = interestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "wf_no_dates" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("express_interest", {
    p_request: parsed.data.requestId,
    p_date_ids: parsed.data.dateIds,
    p_message: parsed.data.message || undefined,
  });
  if (error) return { ok: false, error: workflowErrorKey(error) };
  triggerDispatch(); // send coordinators' "new offer" push alerts now
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function withdrawInterestAction(
  requestId: string,
  reason?: string,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const id = z.guid().safeParse(requestId);
  if (!id.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_interest", {
    p_request: id.data,
    p_reason: reason?.slice(0, 500) || undefined,
  });
  if (error) return { ok: false, error: workflowErrorKey(error) };
  revalidatePath("/dashboard");
  return { ok: true };
}
