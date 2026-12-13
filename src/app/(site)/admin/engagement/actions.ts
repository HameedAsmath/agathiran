"use server";

import { getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { guarded, pgErrorKey } from "@/lib/actions/guard";
import type { ActionResult } from "@/lib/actions/result";
import { parseReportFilters, reportRpcArgs, type SearchParamsLike } from "@/lib/analytics/report-params";
import { toCsv } from "@/lib/analytics/csv";
import { getReferenceData } from "@/lib/data/reference";
import { todayIST } from "@/lib/format";

const EXPORT_LIMIT = 5000;

/** CSV of the engagement report with the same filters as on screen. Sensitive: needs a recent sign-in. */
export async function exportEngagementAction(params: SearchParamsLike): Promise<ActionResult<{ csv: string; filename: string; rows: number }>> {
  return guarded(async () => {
    await requirePermission("reports.export", { sensitive: true });
    const filters = parseReportFilters(typeof params === "object" && params ? params : {});
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("volunteer_engagement_report", reportRpcArgs(filters, EXPORT_LIMIT, 0));
    if (error) return { ok: false, error: pgErrorKey(error) };

    const [t, reference] = await Promise.all([getTranslations(), getReferenceData()]);
    const district = new Map(reference.districts.map((d) => [d.id, d.name_en]));
    const iso = (d: string | null) => (d ? d.slice(0, 10) : "");
    const rows = (data ?? []).map((r) => [
      r.full_name,
      r.email ?? "",
      r.district_id ? (district.get(r.district_id) ?? "") : "",
      t(`admin.status.${r.account_status}`),
      t(`admin.engagement.${r.engagement_level}`),
      iso(r.approved_at),
      iso(r.last_login_at),
      iso(r.last_seen_at),
      r.login_count,
      r.sessions_30d,
      iso(r.last_meaningful_at),
      iso(r.last_interest_at),
      r.interests_total,
      r.allocations_accepted,
      r.assignments_completed,
      r.withdrawals_total,
    ]);
    const header = [
      "name", "email", "district", "account_status", "engagement", "approved_on", "last_login", "last_visit",
      "logins_total", "visits_30_days", "last_contribution", "last_offer_to_help", "offers_to_help",
      "allocations_accepted", "assignments_completed", "withdrawals",
    ].map((k) => t(`engagement.csv.${k}`));

    await supabase.rpc("log_export", {
      p_kind: "volunteer_engagement",
      p_rows: rows.length,
      p_filters: { ...filters, page: undefined },
    });
    return { ok: true, data: { csv: toCsv(header, rows), filename: `agathiran-volunteers-${todayIST()}.csv`, rows: rows.length } };
  });
}

/** Recalculate engagement levels now (after changing thresholds). */
export async function refreshEngagementAction(): Promise<ActionResult<{ changed: number }>> {
  return guarded(async () => {
    await requirePermission("settings.manage");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("refresh_engagement_levels");
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/engagement");
    return { ok: true, data: { changed: Number(data ?? 0) } };
  });
}
