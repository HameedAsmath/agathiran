"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, getCurrentUser, AuthorizationError } from "@/lib/auth/session";
import { guarded, pgErrorKey } from "@/lib/actions/guard";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";
import { requestFormSchema, type ExtractedRequest } from "@/lib/validation/request";
import { parseRequestText } from "@/lib/requests/parse-text";
import { geminiExtractRequest, isGeminiConfigured } from "@/lib/ai/gemini";

const uuid = z.uuid();

/** Create or update a request (always stays a draft until published). */
export async function saveRequestAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return guarded(async () => {
    const user = await getCurrentUser();
    if (!user) throw new AuthorizationError("unauthenticated");
    if (!user.isSuperAdmin && !user.permissions.has("requests.create") && !user.permissions.has("requests.edit")) {
      throw new AuthorizationError("forbidden");
    }
    const parsed = requestFormSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "fixErrors", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
    const p = parsed.data;
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("save_request", {
      p: { ...p, id: p.id || null, district_id: p.district_id || null, location_id: p.location_id || null },
    });
    if (error || !data) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/requests");
    return { ok: true, data: { id: data } };
  });
}

const statusSchema = z.object({
  id: uuid,
  action: z.enum(["publish", "unpublish", "cancel", "archive", "restore"]),
  note: z.string().trim().max(500).optional(),
});

export async function setRequestStatusAction(input: unknown): Promise<ActionResult<{ problems?: string[]; status?: string }>> {
  return guarded(async () => {
    const p = statusSchema.parse(input);
    await requirePermission(p.action === "publish" || p.action === "unpublish" ? "requests.publish" : "requests.archive");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("set_request_status", { p_request: p.id, p_action: p.action, p_note: p.note || undefined });
    if (error) return { ok: false, error: error.code === "22023" ? "invalidTransition" : pgErrorKey(error) };
    const result = data as { ok: boolean; problems?: string[]; status?: string };
    if (!result.ok) return { ok: false, error: "notReady", fieldErrors: Object.fromEntries((result.problems ?? []).map((k) => [k, k])) };
    revalidatePath("/admin/requests");
    revalidatePath("/opportunities");
    revalidatePath("/");
    return { ok: true, data: { status: result.status } };
  });
}

export async function duplicateRequestAction(id: string): Promise<ActionResult<{ id: string }>> {
  return guarded(async () => {
    await requirePermission("requests.create");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("duplicate_request", { p_request: uuid.parse(id) });
    if (error || !data) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/requests");
    return { ok: true, data: { id: data } };
  });
}

export async function deleteDraftAction(id: string): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("requests.delete", { sensitive: true });
    const supabase = await createClient();
    const { error, count } = await supabase.from("requests").delete({ count: "exact" }).eq("id", uuid.parse(id)).eq("status", "draft");
    if (error || !count) return { ok: false, error: error ? pgErrorKey(error) : "notFound" };
    revalidatePath("/admin/requests");
    return { ok: true };
  });
}

export async function similarRequestsAction(
  title: string,
  categoryId: number,
  firstDate: string | null,
  excludeId: string | null,
): Promise<Array<{ id: string; title: string; status: string; first_date: string | null }>> {
  const user = await getCurrentUser();
  if (!user || (!user.isSuperAdmin && !user.permissions.has("requests.create"))) return [];
  if (title.trim().length < 5 || !categoryId) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("find_similar_requests", {
    p_title: title.slice(0, 160),
    p_category: categoryId,
    p_first_date: firstDate && /^\d{4}-\d{2}-\d{2}$/.test(firstDate) ? firstDate : undefined,
    p_exclude: excludeId && uuid.safeParse(excludeId).success ? excludeId : undefined,
  });
  return (data ?? []).map((r) => ({ id: r.id, title: r.title, status: r.status, first_date: r.first_date }));
}

// ---------------------------------------------------------------------
// Smart import: WhatsApp text, dictated text, screenshot or PDF.
// ---------------------------------------------------------------------
const FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_FILE = 4 * 1024 * 1024;

export type ExtractResult = { data: ExtractedRequest; source: "ai" | "rules"; notice?: "aiNotConfigured" | "aiQuota" | "aiFailed" };

export async function extractRequestAction(form: FormData): Promise<ActionResult<ExtractResult>> {
  return guarded(async (): Promise<ActionResult<ExtractResult>> => {
    await requirePermission("requests.create");
    const text = String(form.get("text") ?? "").slice(0, 8000).trim();
    const file = form.get("file");
    const hasFile = file instanceof File && file.size > 0;
    if (!text && !hasFile) return { ok: false, error: "nothingToRead" };
    if (hasFile && (!FILE_TYPES.includes(file.type) || file.size > MAX_FILE)) return { ok: false, error: "fileInvalid" };

    const supabase = await createClient();
    const { data: districtRows } = await supabase.from("districts").select("name_en, name_ta").eq("is_active", true);
    const districts = (districtRows ?? []).map((d) => d.name_en);
    const districtNames = districtRows ?? [];
    const todayIST = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
    const todayStr = `${todayIST.getFullYear()}-${String(todayIST.getMonth() + 1).padStart(2, "0")}-${String(todayIST.getDate()).padStart(2, "0")}`;

    let notice: ExtractResult["notice"];
    if (isGeminiConfigured()) {
      const kind = hasFile ? (file.type === "application/pdf" ? "pdf" : "image") : "text";
      const { data: allowed } = await supabase.rpc("consume_ai_quota", { p_kind: kind });
      if (allowed) {
        const ai = await geminiExtractRequest(
          {
            text: text || undefined,
            file: hasFile ? { mimeType: file.type, base64: Buffer.from(await file.arrayBuffer()).toString("base64") } : undefined,
          },
          todayStr,
          districts,
        );
        if (ai) return { ok: true, data: { data: ai, source: "ai" } };
        notice = "aiFailed";
      } else {
        notice = "aiQuota";
      }
    } else {
      notice = "aiNotConfigured";
    }

    // Fallback: the built-in reader works on text only.
    if (!text) return { ok: false, error: notice === "aiNotConfigured" ? "fileNeedsAi" : "aiUnavailableFile" };
    return { ok: true, data: { data: parseRequestText(text, todayIST, districtNames), source: "rules", notice } };
  });
}
