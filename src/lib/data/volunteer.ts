import "server-only";
import { createClient } from "@/lib/supabase/server";
import { emptyVolunteerProfile, type VolunteerProfileInput } from "@/lib/validation/volunteer";

export type MyVolunteerData = {
  profile: VolunteerProfileInput;
  draftStep: number;
  hasDraft: boolean;
  avatarPath: string | null;
  verificationStatus: "unverified" | "pending" | "verified" | "rejected_document";
  documents: Array<{ id: string; kind: string; review_status: string; created_at: string; original_name: string | null }>;
};

/** Current user's saved profile, overlaid with any in-progress onboarding draft. */
export async function getMyVolunteerData(userId: string): Promise<MyVolunteerData> {
  const supabase = await createClient();
  const [profile, volunteer, cats, locs, dists, langs, draft, docs] = await Promise.all([
    supabase.from("profiles").select("full_name, avatar_path").eq("id", userId).maybeSingle(),
    supabase.from("volunteer_profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("volunteer_categories").select("category_id").eq("user_id", userId),
    supabase.from("volunteer_locations").select("location_id").eq("user_id", userId),
    supabase.from("volunteer_districts").select("district_id").eq("user_id", userId),
    supabase.from("volunteer_languages").select("language_code").eq("user_id", userId),
    supabase.from("onboarding_drafts").select("step, data").eq("user_id", userId).maybeSingle(),
    supabase
      .from("uploaded_documents")
      .select("id, kind, review_status, created_at, original_name")
      .eq("owner_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
  ]);

  const v = volunteer.data;
  const saved: VolunteerProfileInput = {
    ...emptyVolunteerProfile,
    full_name: profile.data?.full_name ?? "",
    ...(v
      ? {
          phone: v.phone ?? "",
          whatsapp_same_as_phone: v.whatsapp_same_as_phone,
          whatsapp: v.whatsapp ?? "",
          area: v.area ?? "",
          district_id: v.district_id ?? 0,
          gender: (v.gender ?? "") as VolunteerProfileInput["gender"],
          can_help_anything: v.can_help_anything,
          available_any_day: v.available_any_day,
          available_weekdays: v.available_weekdays ?? [],
          highest_education: (v.highest_education ?? "") as VolunteerProfileInput["highest_education"],
          subjects: v.subjects ?? [],
          emergency_contact_name: v.emergency_contact_name ?? "",
          emergency_contact_phone: v.emergency_contact_phone ?? "",
          bio: v.bio ?? "",
          show_photo_publicly: v.show_photo_publicly,
          show_area_publicly: v.show_area_publicly,
          joined_by_voice: v.joined_by_voice,
        }
      : {}),
    category_ids: (cats.data ?? []).map((r) => r.category_id),
    location_ids: (locs.data ?? []).map((r) => r.location_id),
    district_ids: (dists.data ?? []).map((r) => r.district_id),
    language_codes: (langs.data ?? []).map((r) => r.language_code),
  };

  const draftData = (draft.data?.data ?? null) as Partial<VolunteerProfileInput> | null;
  return {
    profile: draftData ? { ...saved, ...draftData } : saved,
    draftStep: draft.data?.step ?? 0,
    hasDraft: Boolean(draftData),
    avatarPath: profile.data?.avatar_path ?? null,
    verificationStatus: v?.verification_status ?? "unverified",
    documents: docs.data ?? [],
  };
}
