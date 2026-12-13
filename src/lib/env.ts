import { z } from "zod";

/**
 * Public (browser-safe) configuration. Only NEXT_PUBLIC_* values belong here.
 * Values are read with literal property access so Next.js can inline them at build time.
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().optional(),
  NEXT_PUBLIC_R2_PUBLIC_URL: z.url().optional().or(z.literal("")),
  NEXT_PUBLIC_COORDINATOR_NAME: z.string().default("Yukesh"),
  NEXT_PUBLIC_COORDINATOR_PHONE: z.string().default("9042494852"),
  NEXT_PUBLIC_COORDINATOR2_NAME: z.string().optional(),
  NEXT_PUBLIC_COORDINATOR2_PHONE: z.string().optional(),
});

export type PublicEnv = z.infer<typeof publicSchema>;

let cachedPublic: PublicEnv | null = null;

export function publicEnv(): PublicEnv {
  if (cachedPublic) return cachedPublic;
  const parsed = publicSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || undefined,
    NEXT_PUBLIC_R2_PUBLIC_URL: process.env.NEXT_PUBLIC_R2_PUBLIC_URL || undefined,
    NEXT_PUBLIC_COORDINATOR_NAME: process.env.NEXT_PUBLIC_COORDINATOR_NAME || undefined,
    NEXT_PUBLIC_COORDINATOR_PHONE: process.env.NEXT_PUBLIC_COORDINATOR_PHONE || undefined,
    NEXT_PUBLIC_COORDINATOR2_NAME: process.env.NEXT_PUBLIC_COORDINATOR2_NAME || undefined,
    NEXT_PUBLIC_COORDINATOR2_PHONE: process.env.NEXT_PUBLIC_COORDINATOR2_PHONE || undefined,
  });
  if (!parsed.success) {
    throw new Error(
      "Missing or invalid public environment variables. Copy .env.example to .env.local and fill in the Supabase values.",
    );
  }
  cachedPublic = parsed.data;
  return cachedPublic;
}

/** True when Supabase is configured — lets public pages render gracefully before setup. */
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
