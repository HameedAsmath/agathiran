import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { RequestFormInput } from "@/lib/validation/request";
import type { EditorCategory } from "@/components/requests/request-editor";

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "");

export async function getEditorCategories(): Promise<EditorCategory[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("assistance_categories")
    .select("id, key, name_en, name_ta, form_fields, default_bring_en, default_bring_ta")
    .eq("is_active", true)
    .order("sort_order");
  return data ?? [];
}

/** Load a request into the editor's shape (RLS decides what the caller may see). */
export async function getRequestForEdit(id: string): Promise<RequestFormInput | null> {
  const supabase = await createClient();
  const [{ data: r }, { data: priv }, { data: dates }] = await Promise.all([
    supabase.from("requests").select("*").eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("request_private_details").select("*").eq("request_id", id).maybeSingle(),
    supabase.from("request_dates").select("*").eq("request_id", id).neq("status", "cancelled").order("on_date").order("sort_order"),
  ]);
  if (!r) return null;
  return {
    id: r.id,
    category_id: r.category_id,
    title: r.title,
    subject: r.subject ?? "",
    description: r.description ?? "",
    content_language: r.content_language as "en" | "ta" | "mixed",
    writing_language: r.writing_language ?? "",
    volunteers_needed: r.volunteers_needed,
    district_id: r.district_id ?? "",
    location_id: r.location_id ?? "",
    city: r.city ?? "",
    area: r.area ?? "",
    place_name: r.place_name ?? "",
    full_address: r.full_address ?? "",
    maps_url: r.maps_url ?? "",
    service_mode: r.service_mode as RequestFormInput["service_mode"],
    default_start_time: hhmm(r.default_start_time),
    default_end_time: hhmm(r.default_end_time),
    default_arrival_time: hhmm(r.default_arrival_time),
    default_gate_close_time: hhmm(r.default_gate_close_time),
    time_notes: r.time_notes ?? "",
    class_course: r.class_course ?? "",
    exam_name: r.exam_name ?? "",
    exam_type: r.exam_type ?? "",
    exam_rules: r.exam_rules ?? "",
    travel_from: r.travel_from ?? "",
    travel_to: r.travel_to ?? "",
    travel_mode: r.travel_mode ?? "",
    pages_or_material: r.pages_or_material ?? "",
    what_to_bring: r.what_to_bring ?? "",
    public_note: r.public_note ?? "",
    special_instructions: r.special_instructions ?? "",
    urgency: r.urgency,
    trusted_only: r.trusted_only,
    preferred_gender: (r.preferred_gender ?? "any") as "any" | "female" | "male",
    created_via: r.created_via as RequestFormInput["created_via"],
    private: {
      beneficiary_name: priv?.beneficiary_name ?? "",
      beneficiary_gender: (priv?.beneficiary_gender ?? "") as "" | "female" | "male" | "other",
      disability_notes: priv?.disability_notes ?? "",
      contact_name: priv?.contact_name ?? "",
      contact_phone: priv?.contact_phone ?? "",
      contact_relationship: priv?.contact_relationship ?? "",
      internal_notes: priv?.internal_notes ?? "",
      share_contact_with_allocated: priv?.share_contact_with_allocated ?? true,
      source_text: "",
    },
    dates: (dates ?? []).map((d) => ({
      id: d.id,
      on_date: d.on_date,
      start_time: hhmm(d.start_time),
      end_time: hhmm(d.end_time),
      arrival_time: hhmm(d.arrival_time),
      gate_close_time: hhmm(d.gate_close_time),
      subject: d.subject ?? "",
      writing_language: d.writing_language ?? "",
      volunteers_needed: d.volunteers_needed ?? "",
      note: d.note ?? "",
    })),
  };
}

export const emptyRequest: RequestFormInput = {
  id: "",
  category_id: 0,
  title: "",
  content_language: "en",
  volunteers_needed: 1,
  service_mode: "in_person",
  urgency: "normal",
  trusted_only: false,
  preferred_gender: "any",
  created_via: "manual",
  dates: [],
  private: {
    beneficiary_name: "",
    beneficiary_gender: "",
    disability_notes: "",
    contact_name: "",
    contact_phone: "",
    contact_relationship: "",
    internal_notes: "",
    share_contact_with_allocated: true,
    source_text: "",
  },
};
