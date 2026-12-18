import { describe, expect, it } from "vitest";
import { emptyVolunteerProfile, validateFullProfile } from "@/lib/validation/volunteer";

const minimal = {
  ...emptyVolunteerProfile,
  full_name: "Hameed Asmath",
  phone: "98765 43210",
  area: "Anna Nagar",
  district_id: 3,
  can_help_anything: true,
  language_codes: ["ta"],
  available_any_day: true,
};

describe("short one-page volunteer profile", () => {
  it("accepts only the essentials — no extra districts, towns, education or emergency contact", () => {
    const r = validateFullProfile(minimal);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.phone).toBe("9876543210");
  });
  it("still needs a kind of help, a language and free days", () => {
    expect(validateFullProfile({ ...minimal, can_help_anything: false, category_ids: [] }).success).toBe(false);
    expect(validateFullProfile({ ...minimal, language_codes: [] }).success).toBe(false);
    expect(validateFullProfile({ ...minimal, available_any_day: false, available_weekdays: [] }).success).toBe(false);
  });
  it("still needs the home district", () => {
    expect(validateFullProfile({ ...minimal, district_id: 0 }).success).toBe(false);
  });
  it("keeps earlier answers to questions no longer asked", () => {
    const r = validateFullProfile({ ...minimal, highest_education: "undergraduate", subjects: ["maths"], emergency_contact_name: "Amma" });
    expect(r.success && r.data.subjects).toEqual(["maths"]);
  });
});
