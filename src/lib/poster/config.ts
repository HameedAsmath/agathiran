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
  layout: z.enum(["appeal", "classic", "bold", "minimal"]).default("appeal"),
  primary: hex.default("#1c3d6e"),
  accent: hex.default("#f6c33a"),
  /** Appeal layout: the orange of the "URGENT" banner, venue chip and appeal strip. */
  secondary: hex.default("#e8590c"),
  background: hex.default("#fbf6ec"),
  text: hex.default("#1b2433"),
  pattern: z.enum(["none", "dots", "waves"]).default("none"),
  fontScale: z.number().min(0.8).max(1.3).default(1),
  locale: z.enum(["en", "ta", "both"]).default("both"),
  format: z.enum(["square", "story", "a4"]).default("square"),
  headlineEn: z.string().max(80).default(""),
  headlineTa: z.string().max(80).default(""),
  /** Picture: "auto" (default for the kind of help → default for all → built-in), "builtin", "none", or a library picture id. */
  image: z
    .union([z.enum(["auto", "builtin", "none"]), z.guid()])
    .default("auto"),
  fields: posterFieldsSchema.default({
    date: true,
    time: true,
    place: true,
    needed: true,
    contact: true,
    qr: true,
    logo: true,
  }),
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
  dates: Array<{
    date: string;
    start: string | null;
    end: string | null;
    subject: string | null;
    needed: number;
    languageEn: string | null;
    languageTa: string | null;
  }>;
  placeEn: string | null;
  /** Appeal layout: venue name and address line (public fields only). */
  venueName: string | null;
  venueAddress: string | null;
  /** Every public coordinator contact, for the contacts bar. */
  contacts: Array<{ name: string; phone: string }>;
  totalNeeded: number;
  url: string;
  contactName: string;
  contactPhone: string;
};
