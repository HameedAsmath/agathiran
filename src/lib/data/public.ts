import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export type PublicRequestCard = {
  id: string;
  slug: string;
  title: string;
  categoryKey: string;
  categoryNameEn: string;
  categoryNameTa: string;
  city: string | null;
  placeName: string | null;
  districtEn: string | null;
  districtTa: string | null;
  urgency: "normal" | "high" | "urgent";
  firstDate: string | null;
  lastDate: string | null;
  dateCount: number;
  volunteersNeeded: number;
};

/** Published requests with an upcoming date, soonest first. Anonymous-safe (RLS). */
export async function getUpcomingRequests(limit = 6): Promise<PublicRequestCard[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createClient();
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabase
      .from("requests")
      .select(
        "id, slug, title, city, place_name, urgency, first_date, last_date, volunteers_needed, " +
          "assistance_categories(key, name_en, name_ta), districts(name_en, name_ta), request_dates(count)",
      )
      .eq("status", "published")
      .is("deleted_at", null)
      .gte("last_date", today)
      .order("first_date", { ascending: true })
      .limit(limit)
      .overrideTypes<
        Array<{
          id: string;
          slug: string;
          title: string;
          city: string | null;
          place_name: string | null;
          urgency: "normal" | "high" | "urgent";
          first_date: string | null;
          last_date: string | null;
          volunteers_needed: number;
          assistance_categories: { key: string; name_en: string; name_ta: string } | null;
          districts: { name_en: string; name_ta: string } | null;
          request_dates: Array<{ count: number }>;
        }>,
        { merge: false }
      >();
    if (error || !data) return [];
    return data.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      categoryKey: r.assistance_categories?.key ?? "other",
      categoryNameEn: r.assistance_categories?.name_en ?? "",
      categoryNameTa: r.assistance_categories?.name_ta ?? "",
      city: r.city,
      placeName: r.place_name,
      districtEn: r.districts?.name_en ?? null,
      districtTa: r.districts?.name_ta ?? null,
      urgency: r.urgency,
      firstDate: r.first_date,
      lastDate: r.last_date,
      dateCount: r.request_dates?.[0]?.count ?? 0,
      volunteersNeeded: r.volunteers_needed,
    }));
  } catch {
    return [];
  }
}

export type ImpactStats = { volunteers: number; dutiesCompleted: number; districts: number };

export async function getImpactStats(): Promise<ImpactStats | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("public_impact_stats");
    const row = Array.isArray(data) ? data[0] : null;
    if (error || !row) return null;
    return {
      volunteers: Number(row.volunteers ?? 0),
      dutiesCompleted: Number(row.duties_completed ?? 0),
      districts: Number(row.districts ?? 0),
    };
  } catch {
    return null;
  }
}
