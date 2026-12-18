"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  requirePermission,
  getCurrentUser,
  AuthorizationError,
} from "@/lib/auth/session";
import { guarded, pgErrorKey } from "@/lib/actions/guard";
import type { ActionResult } from "@/lib/actions/result";
import { posterConfigSchema } from "@/lib/poster/config";

const schema = z.object({
  requestId: z.guid(),
  config: posterConfigSchema,
  templateId: z.guid().nullable(),
});

/** Remember poster settings for a request; optionally update a template (posters.manage). */
export async function savePosterAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    const p = schema.parse(input);
    const user = await getCurrentUser();
    if (!user) throw new AuthorizationError("unauthenticated");
    const supabase = await createClient();

    if (p.templateId) {
      await requirePermission("posters.manage");
      // Templates store only the design, not request-specific text or size.
      const design = {
        layout: p.config.layout,
        primary: p.config.primary,
        accent: p.config.accent,
        secondary: p.config.secondary,
        background: p.config.background,
        text: p.config.text,
        pattern: p.config.pattern,
        fontScale: p.config.fontScale,
        fields: p.config.fields,
      };
      const { error } = await supabase
        .from("poster_templates")
        .update({ config: design, layout: p.config.layout })
        .eq("id", p.templateId);
      if (error) return { ok: false, error: pgErrorKey(error) };
      return { ok: true };
    }

    if (
      !user.isSuperAdmin &&
      !user.permissions.has("requests.publish") &&
      !user.permissions.has("posters.manage")
    ) {
      throw new AuthorizationError("forbidden");
    }
    const { error } = await supabase.from("generated_posters").insert({
      request_id: p.requestId,
      locale: p.config.locale,
      format: p.config.format,
      overrides: p.config,
      created_by: user.id,
    });
    if (error) return { ok: false, error: pgErrorKey(error) };
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Poster picture library — Super Admin only (the database enforces this too).
// The file itself is uploaded from the browser straight to the public 'poster-art'
// bucket (storage policy: Super Admin only); these actions record and manage it.
// ---------------------------------------------------------------------------
async function requireSuperAdminUser() {
  const user = await getCurrentUser();
  if (!user) throw new AuthorizationError("unauthenticated");
  if (!user.isSuperAdmin) throw new AuthorizationError("forbidden");
  return user;
}

const registerSchema = z.object({
  path: z.string().regex(/^[0-9a-f-]{36}\.(jpg|png|webp)$/),
  label: z.string().trim().max(80).default(""),
});

export async function registerPosterImageAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  return guarded(async () => {
    const user = await requireSuperAdminUser();
    const p = registerSchema.safeParse(input);
    if (!p.success) return { ok: false, error: "generic" };
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("poster_images")
      .insert({
        storage_path: p.data.path,
        label: p.data.label,
        uploaded_by: user.id,
      })
      .select("id")
      .single();
    if (error) return { ok: false, error: pgErrorKey(error) };
    return { ok: true, data: { id: data.id } };
  });
}

const defaultSchema = z.object({
  id: z.guid(),
  /** "category": default for this kind of help · "all": default for every poster · "none": clear both */
  scope: z.enum(["category", "all", "none"]),
  categoryId: z.number().int().positive().nullable().optional(),
});

export async function setPosterImageDefaultAction(
  input: unknown,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireSuperAdminUser();
    const p = defaultSchema.safeParse(input);
    if (!p.success) return { ok: false, error: "generic" };
    const supabase = await createClient();
    if (p.data.scope === "all") {
      await supabase
        .from("poster_images")
        .update({ is_default: false })
        .eq("is_default", true);
      const { error } = await supabase
        .from("poster_images")
        .update({ is_default: true })
        .eq("id", p.data.id);
      if (error) return { ok: false, error: pgErrorKey(error) };
    } else if (p.data.scope === "category") {
      if (!p.data.categoryId) return { ok: false, error: "generic" };
      await supabase
        .from("poster_images")
        .update({ category_id: null })
        .eq("category_id", p.data.categoryId);
      const { error } = await supabase
        .from("poster_images")
        .update({ category_id: p.data.categoryId })
        .eq("id", p.data.id);
      if (error) return { ok: false, error: pgErrorKey(error) };
    } else {
      const { error } = await supabase
        .from("poster_images")
        .update({ is_default: false, category_id: null })
        .eq("id", p.data.id);
      if (error) return { ok: false, error: pgErrorKey(error) };
    }
    return { ok: true };
  });
}

export async function deletePosterImageAction(
  id: string,
): Promise<ActionResult> {
  return guarded(async () => {
    await requireSuperAdminUser();
    const parsed = z.guid().safeParse(id);
    if (!parsed.success) return { ok: false, error: "generic" };
    const supabase = await createClient();
    const { data: row } = await supabase
      .from("poster_images")
      .select("storage_path")
      .eq("id", parsed.data)
      .maybeSingle();
    if (!row) return { ok: false, error: "notFound" };
    await supabase.storage.from("poster-art").remove([row.storage_path]);
    const { error } = await supabase
      .from("poster_images")
      .delete()
      .eq("id", parsed.data);
    if (error) return { ok: false, error: pgErrorKey(error) };
    return { ok: true };
  });
}
