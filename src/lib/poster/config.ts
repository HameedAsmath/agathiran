import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);

export const posterFieldsSchema = z.object({
  date: z.boolean().default(true),
  time: z.boolean().default(true),
  place: z.boolean().default(true),
  needed: z.boolean().default(true),
  contact: z.boolean().default(true),
  qr: z.boolean().default(true),
  logo: z.boolean().default(true),
});

export const posterConfigSchema = z.object({
  layout: z.enum(["classic", "bold", "minimal"]).default("classic"),
  primary: hex.default("#0f5f53"),
  accent: hex.default("#f2b544"),
  background: hex.default("#fbf8f1"),
  text: hex.default("#12302b"),
  pattern: z.enum(["none", "dots", "waves"]).default("dots"),
  fontScale: z.number().min(0.8).max(1.3).default(1),
  locale: z.enum(["en", "ta", "both"]).default("both"),
  format: z.enum(["square", "story", "a4"]).default("square"),
  headlineEn: z.string().max(80).default(""),
  headlineTa: z.string().max(80).default(""),
  fields: posterFieldsSchema.default({ date: true, time: true, place: true, needed: true, contact: true, qr: true, logo: true }),
});

export type PosterConfig = z.infer<typeof posterConfigSchema>;

export const FORMATS = {
  square: { width: 1080, height: 1080 }, // WhatsApp / Instagram feed
  story: { width: 1080, height: 1920 }, // WhatsApp status / Instagram story
  a4: { width: 1240, height: 1754 }, // print (150 dpi)
} as const;

/** Public-only data the poster may show. Never contains beneficiary details. */
export type PosterData = {
  title: string;
  categoryEn: string;
  categoryTa: string;
  urgent: boolean;
  dates: Array<{ date: string; start: string | null; end: string | null; subject: string | null; needed: number }>;
  placeEn: string | null;
  totalNeeded: number;
  url: string;
  contactName: string;
  contactPhone: string;
};
