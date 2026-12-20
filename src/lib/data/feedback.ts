import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export const PERSON_KINDS = ["helped", "family", "volunteer"] as const;
export type PersonKind = (typeof PERSON_KINDS)[number];

export type Feedback = {
  id: string;
  quoteEn: string | null;
  quoteTa: string | null;
  name: string | null;
  person: PersonKind;
  visible: boolean;
  featured: boolean;
  createdAt: string;
};

/** A safe page number from the address bar. */
export const pageNumber = (v: string | string[] | undefined) => {
  const n = Math.floor(Number(Array.isArray(v) ? v[0] : v));
  return n >= 1 && n <= 10_000 ? n : 1;
};

/**
 * One page of feedback: featured first, then newest. `all` also asks for hidden entries,
 * which the database only gives to people allowed to manage feedback.
 */
export async function getFeedback({ page = 1, size, all = false }: { page?: number; size: number; all?: boolean }): Promise<{ items: Feedback[]; total: number }> {
  if (!isSupabaseConfigured()) return { items: [], total: 0 };
  try {
    const supabase = await createClient();
    const from = (page - 1) * size;
    const columns = "id, quote_en, quote_ta, display_name, person, is_visible, is_featured, created_at";
    let q = supabase.from("feedback").select(columns, { count: "exact" });
    if (!all) q = q.eq("is_visible", true);
    const { data, count, error } = await q
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + size - 1);
    if (error) return { items: [], total: 0 };
    return {
      total: count ?? 0,
      items: data.map((r) => ({
        id: r.id,
        quoteEn: r.quote_en,
        quoteTa: r.quote_ta,
        name: r.display_name,
        person: r.person as PersonKind,
        visible: r.is_visible,
        featured: r.is_featured,
        createdAt: r.created_at,
      })),
    };
  } catch {
    return { items: [], total: 0 };
  }
}
