import { z } from "zod";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const optText = (max: number) => z.string().trim().max(max, { message: "tooLong" }).optional().default("");
const optTime = z
  .string()
  .optional()
  .default("")
  .refine((v) => v === "" || TIME.test(v), { message: "timeInvalid" });
const optPhone = z
  .string()
  .optional()
  .default("")
  .transform((v) => v.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, ""))
  .refine((v) => v === "" || /^[6-9]\d{9}$/.test(v), { message: "phoneInvalid" });

export const SERVICE_MODES = ["in_person", "home", "online", "phone"] as const;
export const URGENCIES = ["normal", "high", "urgent"] as const;

/** Fields that only appear for certain categories (driven by assistance_categories.form_fields). */
export const DYNAMIC_FIELDS = [
  "class_course",
  "exam_name",
  "exam_type",
  "exam_rules",
  "writing_language",
  "gate_close_time",
  "subject",
  "pages_or_material",
  "travel_from",
  "travel_to",
  "travel_mode",
] as const;
export type DynamicField = (typeof DYNAMIC_FIELDS)[number];

export const requestDateSchema = z
  .object({
    id: z.string().optional().default(""),
    on_date: z.string().regex(DATE, { message: "dateInvalid" }),
    start_time: optTime,
    end_time: optTime,
    arrival_time: optTime,
    gate_close_time: optTime,
    subject: optText(120),
    writing_language: optText(3),
    volunteers_needed: z.union([z.coerce.number().int().min(1).max(200), z.literal("")]).optional().default(""),
    note: optText(500),
  })
  .refine((d) => !d.start_time || !d.end_time || d.end_time > d.start_time, { message: "endBeforeStart", path: ["end_time"] });

export const requestFormSchema = z.object({
  id: z.string().optional().default(""),
  category_id: z.coerce.number().int().positive({ message: "required" }),
  title: z.string().trim().min(3, { message: "titleShort" }).max(160, { message: "tooLong" }),
  subject: optText(120),
  description: optText(4000),
  content_language: z.enum(["en", "ta", "mixed"]).default("en"),
  writing_language: optText(3),
  volunteers_needed: z.coerce.number().int().min(1, { message: "required" }).max(200).default(1),
  district_id: z.union([z.coerce.number().int().positive(), z.literal(""), z.literal(0)]).optional().default(""),
  location_id: z.union([z.coerce.number().int().positive(), z.literal(""), z.literal(0)]).optional().default(""),
  city: optText(120),
  area: optText(120),
  place_name: optText(200),
  full_address: optText(500),
  maps_url: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((v) => v === "" || /^https:\/\/[^\s]+$/i.test(v), { message: "urlInvalid" }),
  service_mode: z.enum(SERVICE_MODES).default("in_person"),
  default_start_time: optTime,
  default_end_time: optTime,
  default_arrival_time: optTime,
  default_gate_close_time: optTime,
  time_notes: optText(500),
  class_course: optText(120),
  exam_name: optText(160),
  exam_type: optText(80),
  exam_rules: optText(1000),
  travel_from: optText(200),
  travel_to: optText(200),
  travel_mode: optText(120),
  pages_or_material: optText(300),
  what_to_bring: optText(500),
  public_note: optText(1000),
  special_instructions: optText(1000),
  urgency: z.enum(URGENCIES).default("normal"),
  trusted_only: z.boolean().default(false),
  preferred_gender: z.enum(["any", "female", "male"]).default("any"),
  created_via: z.enum(["manual", "voice", "whatsapp_text", "document", "duplicate"]).default("manual"),
  private: z
    .object({
      beneficiary_name: optText(120),
      beneficiary_gender: z.enum(["", "female", "male", "other"]).optional().default(""),
      disability_notes: optText(1000),
      contact_name: optText(120),
      contact_phone: optPhone,
      contact_relationship: optText(60),
      internal_notes: optText(2000),
      share_contact_with_allocated: z.boolean().default(true),
      source_text: optText(8000),
    })
    .default({
      beneficiary_name: "",
      beneficiary_gender: "",
      disability_notes: "",
      contact_name: "",
      contact_phone: "",
      contact_relationship: "",
      internal_notes: "",
      share_contact_with_allocated: true,
      source_text: "",
    }),
  dates: z.array(requestDateSchema).max(60, { message: "tooManyDates" }).default([]),
});

export type RequestFormInput = z.input<typeof requestFormSchema>;
export type RequestForm = z.output<typeof requestFormSchema>;
export type RequestDateInput = z.input<typeof requestDateSchema>;

export const emptyRequestDate = (on_date = ""): RequestDateInput => ({
  id: "",
  on_date,
  start_time: "",
  end_time: "",
  arrival_time: "",
  gate_close_time: "",
  subject: "",
  writing_language: "",
  volunteers_needed: "",
  note: "",
});

// ---------------------------------------------------------------------
// Extraction result (from Gemini or the rule-based reader). Everything is
// optional — it pre-fills the form, and the admin reviews before saving.
// ---------------------------------------------------------------------
const nullableStr = (max: number) =>
  z
    .string()
    .nullish()
    .transform((v) => (v ? v.slice(0, max) : null));
const nullableTime = z
  .string()
  .nullish()
  .transform((v) => (v && TIME.test(v) ? v : null));

export const extractedRequestSchema = z.object({
  category_key: z
    .enum(["exam_scribe", "reader", "travel_escort", "audiobook_recording", "assignment_support", "event_help", "other"])
    .nullish()
    .transform((v) => v ?? null),
  title: nullableStr(160),
  description: nullableStr(2000),
  class_course: nullableStr(120),
  exam_name: nullableStr(160),
  exam_type: nullableStr(80),
  writing_language: z
    .string()
    .nullish()
    .transform((v) => (v && /^[a-z]{2,3}$/.test(v) ? v : null)),
  district_name: nullableStr(60),
  city: nullableStr(120),
  area: nullableStr(120),
  place_name: nullableStr(200),
  full_address: nullableStr(500),
  start_time: nullableTime,
  end_time: nullableTime,
  arrival_time: nullableTime,
  volunteers_needed: z.coerce.number().int().min(1).max(200).nullish().transform((v) => v ?? null),
  preferred_gender: z.enum(["any", "female", "male"]).nullish().transform((v) => v ?? null),
  urgent: z.boolean().nullish().transform((v) => v ?? false),
  travel_from: nullableStr(200),
  travel_to: nullableStr(200),
  travel_mode: nullableStr(120),
  contact_name: nullableStr(120),
  contact_phone: nullableStr(15),
  beneficiary_notes: nullableStr(500),
  dates: z
    .array(
      z.object({
        on_date: z.string().regex(DATE),
        subject: nullableStr(120),
        writing_language: z
          .string()
          .nullish()
          .transform((v) => (v && /^[a-z]{2,3}$/.test(v) ? v : null)),
        start_time: nullableTime,
        end_time: nullableTime,
        volunteers_needed: z.coerce.number().int().min(1).max(200).nullish().transform((v) => v ?? null),
      }),
    )
    .max(60)
    .default([]),
  missing: z.array(z.string().max(200)).max(10).default([]),
});

export type ExtractedRequest = z.output<typeof extractedRequestSchema>;
