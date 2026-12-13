"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { fieldErrorsFrom, type ActionResult } from "@/lib/actions/result";
import { STEP_SCHEMAS, validateFullProfile } from "@/lib/validation/volunteer";

function dbErrorKey(error: { code?: string; message?: string } | null): string {
  if (!error) return "generic";
  if (error.code === "23505" && error.message?.includes("phone")) return "phoneTaken";
  if (error.code === "42501") return "notAllowed";
  return "generic";
}

/** Save one step to the draft table so volunteers can stop and continue later. */
export async function saveOnboardingDraftAction(step: number, data: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const stepIndex = z.number().int().min(0).max(STEP_SCHEMAS.length).safeParse(step);
  if (!stepIndex.success) return { ok: false, error: "generic" };

  // Validate the step just completed so drafts never hold invalid data for that step.
  const schema = STEP_SCHEMAS[Math.max(0, stepIndex.data - 1)];
  const parsed = schema.safeParse(data);
  if (!parsed.success) return { ok: false, error: "fixErrors", fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const supabase = await createClient();
  const { data: existing } = await supabase.from("onboarding_drafts").select("data").eq("user_id", user.id).maybeSingle();
  const merged = { ...((existing?.data as object | null) ?? {}), ...(parsed.data as object) };
  const { error } = await supabase
    .from("onboarding_drafts")
    .upsert({ user_id: user.id, step: stepIndex.data, data: merged }, { onConflict: "user_id" });
  if (error) return { ok: false, error: "generic" };
  await supabase.from("profiles").update({ onboarding_step: stepIndex.data }).eq("id", user.id);
  return { ok: true };
}

/** Save the whole profile (finishing onboarding, or editing later). */
export async function saveVolunteerProfileAction(data: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const parsed = validateFullProfile(data);
  if (!parsed.success) return { ok: false, error: "fixErrors", fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const p = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_my_volunteer_profile", {
    p: {
      ...p,
      whatsapp: p.whatsapp_same_as_phone ? "" : p.whatsapp,
      district_id: p.district_id || null,
    },
    p_complete: true,
  });
  if (error) return { ok: false, error: dbErrorKey(error) };
  // No revalidatePath here: it would refresh /onboarding, which redirects completed
  // volunteers away before the thank-you screen shows. Pages are dynamic anyway and
  // the edit screen calls router.refresh() itself.
  return { ok: true };
}

const avatarPathSchema = z.string().regex(/^[0-9a-f-]{36}\/avatar-[0-9a-z]{6,20}\.(jpg|png|webp)$/);

/** The browser uploads to the user's own folder (storage policy); we only record the path. */
export async function setAvatarAction(path: string | null): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  if (path !== null) {
    const parsed = avatarPathSchema.safeParse(path);
    if (!parsed.success || !path.startsWith(`${user.id}/`)) return { ok: false, error: "generic" };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", user.id);
  if (error) return { ok: false, error: "generic" };
  revalidatePath("/profile");
  return { ok: true };
}

const documentSchema = z.object({
  path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-z-]{8,60}\.(pdf|jpg|png|webp)$/),
  mime: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
  size: z.number().int().positive().max(5 * 1024 * 1024),
  name: z.string().max(200),
  kind: z.enum(["address_proof", "id_proof"]),
});

/** Record an uploaded verification document (file is already in the private bucket). */
export async function registerDocumentAction(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const parsed = documentSchema.safeParse(input);
  if (!parsed.success || !parsed.data.path.startsWith(`${user.id}/`)) return { ok: false, error: "generic" };

  const supabase = await createClient();
  const { error } = await supabase.from("uploaded_documents").insert({
    owner_id: user.id,
    kind: parsed.data.kind,
    storage_path: parsed.data.path,
    mime_type: parsed.data.mime,
    size_bytes: parsed.data.size,
    original_name: parsed.data.name.replace(/[^\p{L}\p{N} ._()-]/gu, "").slice(0, 200),
    review_status: "pending",
  });
  if (error) return { ok: false, error: "generic" };
  revalidatePath("/profile");
  return { ok: true };
}
