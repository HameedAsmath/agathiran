"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/session";
import { guarded } from "@/lib/actions/guard";
import type { ActionResult } from "@/lib/actions/result";
import { triggerDispatch } from "@/lib/notify/trigger";

const audienceSchemaShape = {
  district_ids: z.array(z.number().int().positive()).max(40).default([]),
  languages: z.array(z.string().regex(/^[a-z]{2,3}$/)).max(15).default([]),
  category_ids: z.array(z.number().int().positive()).max(20).default([]),
  tag_ids: z.array(z.guid()).max(30).default([]),
  interested_in: z.guid().or(z.literal("")).default(""),
};
const audienceSchema = z.object(audienceSchemaShape);

export async function previewAudienceAction(filter: unknown): Promise<ActionResult<{ total: number; sample: string[] }>> {
  return guarded(async () => {
    await requirePermission("messages.bulk");
    const f = audienceSchema.parse(filter);
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("preview_audience", { p_filter: f });
    if (error) return { ok: false, error: "generic" };
    const row = data?.[0];
    return { ok: true, data: { total: Number(row?.total ?? 0), sample: row?.sample ?? [] } };
  });
}

const sendSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(1).max(4000),
  filter: audienceSchema,
  channels: z.array(z.enum(["in_app", "email", "push"])).min(1),
  key: z.string().min(8).max(80),
  requestId: z.guid().nullable().optional(),
});

export async function sendAnnouncementAction(input: unknown): Promise<ActionResult<{ recipients: number }>> {
  return guarded(async () => {
    await requirePermission("messages.bulk", { sensitive: true });
    const p = sendSchema.parse(input);
    const supabase = await createClient();
    const channels = Array.from(new Set(["in_app" as const, ...p.channels]));
    const { data, error } = await supabase.rpc("send_announcement", {
      p_title: p.title,
      p_body: p.body,
      p_filter: p.filter,
      p_channels: channels,
      p_idempotency_key: p.key,
      p_request: p.requestId ?? (p.filter.interested_in || undefined),
    });
    if (error) return { ok: false, error: error.message === "duplicate_send" ? "duplicateSend" : error.code === "42501" ? "notAllowed" : "generic" };
    triggerDispatch();
    revalidatePath("/admin/announcements");
    return { ok: true, data: { recipients: Number((data as { recipients: number }).recipients) } };
  });
}

export async function notifyMatchingAction(requestId: string, dryRun: boolean): Promise<ActionResult<{ total: number; sent?: number; sample?: string[] }>> {
  return guarded(async () => {
    await requirePermission("requests.publish");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("notify_matching_volunteers", { p_request: z.guid().parse(requestId), p_dry_run: dryRun });
    if (error) return { ok: false, error: error.code === "42501" ? "notAllowed" : error.message === "not_open" ? "wf_not_open" : "generic" };
    if (!dryRun) triggerDispatch();
    const d = data as { total: number; sent?: number; sample?: string[] };
    return { ok: true, data: { total: Number(d.total), sent: d.sent, sample: d.sample ?? [] } };
  });
}
