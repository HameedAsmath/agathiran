"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/session";
import { guarded, pgErrorKey } from "@/lib/actions/guard";
import type { ActionResult } from "@/lib/actions/result";
import { DYNAMIC_FIELDS } from "@/lib/validation/request";

const schema = z.object({
  id: z.number().int().positive().optional(),
  name_en: z.string().trim().min(2).max(60),
  name_ta: z.string().trim().min(1).max(60),
  description_en: z.string().trim().max(200).optional(),
  description_ta: z.string().trim().max(200).optional(),
  form_fields: z.array(z.enum(DYNAMIC_FIELDS)).max(DYNAMIC_FIELDS.length),
  default_bring_en: z.string().trim().max(300).optional(),
  default_bring_ta: z.string().trim().max(300).optional(),
  sort_order: z.number().int().min(0).max(999),
  is_active: z.boolean(),
});

export async function saveCategoryAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("categories.manage");
    const p = schema.parse(input);
    const supabase = await createClient();
    const row = {
      name_en: p.name_en,
      name_ta: p.name_ta,
      description_en: p.description_en || null,
      description_ta: p.description_ta || null,
      form_fields: p.form_fields,
      default_bring_en: p.default_bring_en || null,
      default_bring_ta: p.default_bring_ta || null,
      sort_order: p.sort_order,
      is_active: p.is_active,
    };
    const key =
      p.name_en
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 36) || "category";
    const { error } = p.id
      ? await supabase.from("assistance_categories").update(row).eq("id", p.id)
      : await supabase.from("assistance_categories").insert({ ...row, key: /^[a-z]/.test(key) ? key : `c_${key}` });
    if (error) return { ok: false, error: pgErrorKey(error) };
    revalidatePath("/admin/categories");
    revalidatePath("/", "layout");
    return { ok: true };
  });
}
