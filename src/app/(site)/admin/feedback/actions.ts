"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePermission } from "@/lib/auth/session";
import { guarded, pgErrorKey } from "@/lib/actions/guard";
import type { ActionResult } from "@/lib/actions/result";

const quote = z
  .string()
  .trim()
  .max(800)
  .refine((s) => s === "" || s.length >= 10)
  .transform((s) => s || null);

const schema = z
  .object({
    id: z.guid().optional(),
    quoteEn: quote,
    quoteTa: quote,
    name: z
      .string()
      .trim()
      .max(80)
      .transform((s) => s || null),
    person: z.enum(["helped", "family", "volunteer"]),
    visible: z.boolean(),
    featured: z.boolean(),
    // The person (or their guardian) agreed to this being public. Required every time.
    consent: z.literal(true),
  })
  .refine((v) => v.quoteEn || v.quoteTa);

function refresh() {
  revalidatePath("/admin/feedback");
  revalidatePath("/stories");
  revalidatePath("/");
}

export async function saveFeedbackAction(input: unknown): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("feedback.manage");
    const p = schema.parse(input);
    const supabase = await createClient();
    const row = {
      quote_en: p.quoteEn,
      quote_ta: p.quoteTa,
      display_name: p.name,
      person: p.person,
      is_visible: p.visible,
      is_featured: p.featured,
      consent_given: true,
    };
    if (p.id) {
      const { data, error } = await supabase.from("feedback").update(row).eq("id", p.id).select("id");
      if (error) return { ok: false, error: pgErrorKey(error) };
      if (!data.length) return { ok: false, error: "notFound" };
    } else {
      const { error } = await supabase.from("feedback").insert(row);
      if (error) return { ok: false, error: pgErrorKey(error) };
    }
    refresh();
    return { ok: true };
  });
}

export async function setFeedbackVisibleAction(id: string, visible: boolean): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("feedback.manage");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("feedback")
      .update({ is_visible: z.boolean().parse(visible) })
      .eq("id", z.guid().parse(id))
      .select("id");
    if (error) return { ok: false, error: pgErrorKey(error) };
    if (!data.length) return { ok: false, error: "notFound" };
    refresh();
    return { ok: true };
  });
}

/** Permanent: if someone takes back their permission, their words must really go. */
export async function deleteFeedbackAction(id: string): Promise<ActionResult> {
  return guarded(async () => {
    await requirePermission("feedback.manage");
    const supabase = await createClient();
    const { error } = await supabase.from("feedback").delete().eq("id", z.guid().parse(id));
    if (error) return { ok: false, error: pgErrorKey(error) };
    refresh();
    return { ok: true };
  });
}
