import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { FlagView } from "@/components/admin/flags";

type Status = FlagView["status"];

/** Flags readable by the current user (RLS: flags.view, never the flagged person). */
export async function loadFlags(opts: { userId?: string; statuses?: Status[]; limit?: number }, locale: string): Promise<FlagView[]> {
  const supabase = await createClient();
  let q = supabase
    .from("suspicious_user_flags")
    .select(
      "id, user_id, reason, internal_message, status, flagged_at, resolved_at, resolution_note, person:profiles!suspicious_user_flags_user_id_fkey(full_name), flagger:profiles!suspicious_user_flags_flagged_by_fkey(full_name), resolver:profiles!suspicious_user_flags_resolved_by_fkey(full_name)",
    )
    .order("flagged_at", { ascending: false })
    .limit(opts.limit ?? 100);
  if (opts.userId) q = q.eq("user_id", opts.userId);
  if (opts.statuses?.length) q = q.in("status", opts.statuses);
  const { data } = await q;
  const fmt = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  return (data ?? []).map((f) => ({
    id: f.id,
    userId: f.user_id,
    userName: f.person?.full_name || "—",
    reason: f.reason,
    message: f.internal_message,
    status: f.status,
    flaggedBy: f.flagger?.full_name || "—",
    flaggedAt: fmt.format(new Date(f.flagged_at)),
    resolvedBy: f.resolver?.full_name ?? null,
    resolvedAt: f.resolved_at ? fmt.format(new Date(f.resolved_at)) : null,
    note: f.resolution_note,
  }));
}
