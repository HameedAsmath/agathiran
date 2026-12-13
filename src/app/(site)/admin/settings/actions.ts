"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { guarded, pgErrorKey } from "@/lib/actions/guard";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";

const days = z.coerce.number().int().min(1).max(3650);
const schema = z.object({
  new_days: days,
  no_login_days: days,
  no_activity_days: days,
  no_interest_days: days,
});

/** Save engagement thresholds and reclassify everyone straight away. Sensitive (password re-check). */
export async function saveEngagementSettingsAction(input: unknown): Promise<ActionResult<{ changed: number }>> {
  return guarded(async () => {
    const me = await requirePermission("settings.manage", { sensitive: true });
    const p = schema.safeParse(input);
    if (!p.success) return { ok: false, error: "invalidThresholds", fieldErrors: fieldErrorsFrom(p.error.issues) };
    const supabase = await createClient();
    const rows = Object.entries(p.data).map(([k, v]) => ({ key: `engagement.${k}`, value: v, updated_by: me.id, updated_at: new Date().toISOString() }));
    const { error } = await supabase.from("app_settings").upsert(rows, { onConflict: "key" });
    if (error) return { ok: false, error: pgErrorKey(error) };
    const { data, error: refreshError } = await supabase.rpc("refresh_engagement_levels");
    if (refreshError) return { ok: false, error: pgErrorKey(refreshError) };
    revalidatePath("/admin/settings");
    revalidatePath("/admin/engagement");
    return { ok: true, data: { changed: Number(data ?? 0) } };
  });
}
