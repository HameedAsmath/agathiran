"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/session";
import { guarded } from "@/lib/actions/guard";
import type { ActionResult } from "@/lib/actions/result";
import { triggerDispatch } from "@/lib/notify/trigger";
import { workflowErrorKey } from "@/lib/actions/workflow-errors";

const uuid = z.guid();
const reason = z.string().trim().max(500).optional();

function refresh(requestId?: string) {
  revalidatePath("/admin", "layout");
  if (requestId) revalidatePath(`/admin/requests/${requestId}/allocate`);
}

export async function allocateAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("allocations.manage");
    const p = z
      .object({
        dateId: uuid,
        volunteerId: uuid,
        backup: z.boolean().default(false),
      })
      .parse(input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("allocate_volunteer", {
      p_date: p.dateId,
      p_volunteer: p.volunteerId,
      p_backup: p.backup,
    });
    if (error) return { ok: false, error: workflowErrorKey(error) };
    triggerDispatch();
    refresh();
    return { ok: true };
  });
}

export async function cancelAllocationAction(
  input: unknown,
): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("allocations.manage");
    const p = z.object({ allocationId: uuid, reason }).parse(input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("cancel_allocation", {
      p_allocation: p.allocationId,
      p_reason: p.reason || undefined,
    });
    if (error) return { ok: false, error: workflowErrorKey(error) };
    triggerDispatch();
    refresh();
    return { ok: true };
  });
}

export async function recordExternalAction(
  input: unknown,
): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("external_assignments.manage");
    const p = z
      .object({
        dateId: uuid,
        name: z.string().trim().min(2).max(120),
        phone: z.string().trim().max(20).optional(),
        notes: reason,
      })
      .parse(input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("record_external_assignment", {
      p_date: p.dateId,
      p_name: p.name,
      p_phone: p.phone || undefined,
      p_notes: p.notes || undefined,
    });
    if (error) return { ok: false, error: workflowErrorKey(error) };
    triggerDispatch();
    refresh();
    return { ok: true };
  });
}

export async function cancelExternalAction(id: string): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("external_assignments.manage");
    const supabase = await createClient();
    const { error } = await supabase.rpc("cancel_external_assignment", {
      p_id: uuid.parse(id),
    });
    if (error) return { ok: false, error: workflowErrorKey(error) };
    triggerDispatch();
    refresh();
    return { ok: true };
  });
}

export async function decideWithdrawalAction(
  input: unknown,
): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("allocations.manage");
    const p = z
      .object({ withdrawalId: uuid, approve: z.boolean(), note: reason })
      .parse(input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("decide_withdrawal", {
      p_withdrawal: p.withdrawalId,
      p_approve: p.approve,
      p_note: p.note || undefined,
    });
    if (error) return { ok: false, error: workflowErrorKey(error) };
    triggerDispatch();
    refresh();
    return { ok: true };
  });
}

export async function confirmCompletionAction(
  input: unknown,
): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("requests.complete");
    const p = z
      .object({
        requestId: uuid,
        completed: z.boolean(),
        reason,
        noShow: z.array(uuid).max(200).default([]),
        peopleHelped: z.number().int().min(0).max(1000).nullable().optional(),
      })
      .parse(input);
    const supabase = await createClient();
    const { error } = await supabase.rpc("confirm_completion", {
      p_request: p.requestId,
      p_completed: p.completed,
      p_reason: p.reason || undefined,
      p_no_show: p.noShow,
      p_people_helped: p.peopleHelped ?? undefined,
    });
    if (error) return { ok: false, error: workflowErrorKey(error) };
    triggerDispatch();
    refresh(p.requestId);
    revalidatePath(`/admin/requests/${p.requestId}`);
    return { ok: true };
  });
}

export async function resolveAlertAction(id: string): Promise<ActionResult> {
  return guarded(async () => {
    const user = await requirePermission("alerts.view");
    const supabase = await createClient();
    const { error } = await supabase
      .from("admin_alerts")
      .update({ resolved_at: new Date().toISOString(), resolved_by: user.id })
      .eq("id", uuid.parse(id));
    if (error) return { ok: false, error: "generic" };
    revalidatePath("/admin");
    return { ok: true };
  });
}

/** Opening a request's Volunteers page marks its new offers as seen (clears the badges). */
export async function markOffersSeenAction(requestId: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/.test(requestId)) return;
  const supabase = await createClient();
  await supabase.rpc("mark_offers_seen", { p_request: requestId });
}
