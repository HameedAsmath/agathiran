"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/actions/result";
import { triggerDispatch } from "@/lib/notify/trigger";
import { workflowErrorKey } from "@/lib/actions/workflow-errors";

const schema = z.object({ allocationId: z.guid(), reason: z.string().trim().max(500).optional() });

export async function respondAllocationAction(input: unknown, accept: boolean): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_allocation", { p_allocation: p.data.allocationId, p_accept: accept, p_reason: p.data.reason || undefined });
  if (error) return { ok: false, error: workflowErrorKey(error) };
  triggerDispatch();
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function requestWithdrawalAction(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_withdrawal", { p_allocation: p.data.allocationId, p_reason: p.data.reason || undefined });
  if (error) return { ok: false, error: workflowErrorKey(error) };
  triggerDispatch();
  revalidatePath("/dashboard");
  return { ok: true };
}
