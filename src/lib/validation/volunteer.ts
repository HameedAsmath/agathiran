import { z } from "zod";

/** Accepts "98765 43210", "+91 98765-43210", "09876543210" → "9876543210". */
export function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

const phone = z
  .string()
  .transform(normalizeIndianPhone)
  .refine((v) => /^[6-9]\d{9}$/.test(v), { message: "phoneInvalid" });

const optionalPhone = z
  .string()
  .optional()
  .transform((v) => (v ? normalizeIndianPhone(v) : ""))
  .refine((v) => v === "" || /^[6-9]\d{9}$/.test(v), { message: "phoneInvalid" });

const text = (max: number) => z.string().trim().max(max, { message: "tooLong" });

export const SUBJECT_KEYS = [
  "tamil",
  "english",
  "maths",
  "science",
  "social_science",
  "physics",
  "chemistry",
  "biology",
  "computer_science",
  "commerce",
  "accountancy",
  "economics",
  "history",
  "hindi",
] as const;

export const EDUCATION_LEVELS = [
  "school",
  "higher_secondary",
  "diploma",
  "undergraduate",
  "postgraduate",
  "doctorate",
  "other",
] as const;

/** Each onboarding step validates only its own fields. */
export const aboutStep = z.object({
  full_name: z.string().trim().min(2, { message: "nameShort" }).max(120, { message: "nameShort" }),
  phone,
  whatsapp_same_as_phone: z.boolean(),
  whatsapp: optionalPhone,
  area: text(120).min(2, { message: "required" }),
  district_id: z.coerce.number().int().positive({ message: "required" }),
  gender: z.enum(["female", "male", "other", "prefer_not", ""]).optional(),
});

const helpShape = {
  can_help_anything: z.boolean(),
  category_ids: z.array(z.number().int().positive()).max(20),
  district_ids: z.array(z.number().int().positive()).max(40),
  location_ids: z.array(z.number().int().positive()).max(200),
};

export const helpStep = z
  .object(helpShape)
  .refine((v) => v.can_help_anything || v.category_ids.length > 0, { message: "pickOne", path: ["category_ids"] })
  .refine((v) => v.district_ids.length > 0 || v.location_ids.length > 0, { message: "pickOne", path: ["district_ids"] });

const languagesShape = {
  language_codes: z.array(z.string().regex(/^[a-z]{2,3}$/)).min(1, { message: "pickOne" }).max(15),
  available_any_day: z.boolean(),
  available_weekdays: z.array(z.number().int().min(0).max(6)).max(7),
};

export const languagesStep = z
  .object(languagesShape)
  .refine((v) => v.available_any_day || v.available_weekdays.length > 0, { message: "pickOne", path: ["available_weekdays"] });

export const educationStep = z.object({
  highest_education: z.union([z.enum(EDUCATION_LEVELS), z.literal("")]).optional(),
  subjects: z.array(text(60).min(1)).max(30),
});

export const extrasStep = z.object({
  emergency_contact_name: text(120).optional(),
  emergency_contact_phone: optionalPhone,
  bio: text(600).optional(),
  show_photo_publicly: z.boolean(),
  show_area_publicly: z.boolean(),
});

export const volunteerProfileSchema = z.object({
  ...aboutStep.shape,
  ...helpShape,
  ...languagesShape,
  ...educationStep.shape,
  ...extrasStep.shape,
  joined_by_voice: z.boolean().optional(),
});

export type VolunteerProfileInput = z.input<typeof volunteerProfileSchema>;
export type VolunteerProfile = z.output<typeof volunteerProfileSchema>;

export const STEP_SCHEMAS = [aboutStep, helpStep, languagesStep, educationStep, extrasStep] as const;

/** Full-profile validation (used on final save) re-applies the cross-field rules. */
export function validateFullProfile(input: unknown) {
  const base = volunteerProfileSchema.safeParse(input);
  if (!base.success) return base;
  for (const step of [helpStep, languagesStep]) {
    const r = step.safeParse(base.data);
    if (!r.success) return { success: false as const, error: r.error };
  }
  return base;
}

export const emptyVolunteerProfile: VolunteerProfileInput = {
  full_name: "",
  phone: "",
  whatsapp_same_as_phone: true,
  whatsapp: "",
  area: "",
  district_id: 0,
  gender: "",
  can_help_anything: false,
  category_ids: [],
  district_ids: [],
  location_ids: [],
  language_codes: [],
  available_any_day: false,
  available_weekdays: [],
  highest_education: "",
  subjects: [],
  emergency_contact_name: "",
  emergency_contact_phone: "",
  bio: "",
  show_photo_publicly: true,
  show_area_publicly: false,
  joined_by_voice: false,
};
