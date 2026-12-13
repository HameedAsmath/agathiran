import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Category = { id: number; key: string; name_en: string; name_ta: string; description_en: string | null; description_ta: string | null };
export type District = { id: number; name_en: string; name_ta: string };
export type Location = { id: number; district_id: number; name_en: string; name_ta: string };
export type Language = { code: string; name_en: string; name_ta: string };

export type ReferenceData = {
  categories: Category[];
  districts: District[];
  locations: Location[];
  languages: Language[];
};

/** Active reference lists (public data; RLS allows everyone to read). */
export async function getReferenceData(): Promise<ReferenceData> {
  const supabase = await createClient();
  const [categories, districts, locations, languages] = await Promise.all([
    supabase
      .from("assistance_categories")
      .select("id, key, name_en, name_ta, description_en, description_ta")
      .eq("is_active", true)
      .order("sort_order"),
    supabase.from("districts").select("id, name_en, name_ta").eq("is_active", true).order("name_en"),
    supabase.from("supported_locations").select("id, district_id, name_en, name_ta").eq("is_active", true).order("name_en"),
    supabase.from("languages").select("code, name_en, name_ta").eq("is_active", true).order("sort_order"),
  ]);
  return {
    categories: categories.data ?? [],
    districts: districts.data ?? [],
    locations: locations.data ?? [],
    languages: languages.data ?? [],
  };
}

/** Pick the label for the current interface language. */
export function label(item: { name_en: string; name_ta: string }, locale: string): string {
  return locale === "ta" ? item.name_ta : item.name_en;
}
