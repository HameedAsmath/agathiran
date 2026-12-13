"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission, getCurrentUser, AuthorizationError } from "@/lib/auth/session";
import { guarded, pgErrorKey } from "@/lib/actions/guard";
import type { ActionResult } from "@/lib/actions/result";
import { posterConfigSchema } from "@/lib/poster/config";

const schema = z.object({ requestId: z.uuid(), config: posterConfigSchema, templateId: z.uuid().nullable() });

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
      const design = { layout: p.config.layout, primary: p.config.primary, accent: p.config.accent, background: p.config.background, text: p.config.text, pattern: p.config.pattern, fontScale: p.config.fontScale, fields: p.config.fields };
      const { error } = await supabase.from("poster_templates").update({ config: design, layout: p.config.layout }).eq("id", p.templateId);
      if (error) return { ok: false, error: pgErrorKey(error) };
      return { ok: true };
    }

    if (!user.isSuperAdmin && !user.permissions.has("requests.publish") && !user.permissions.has("posters.manage")) {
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
