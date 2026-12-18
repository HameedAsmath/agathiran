import { z } from "zod";

/**
 * Shared between client (React Hook Form) and server (Server Actions).
 * Messages are translation KEYS under the "validation" namespace, resolved in the UI.
 */
const email = z
  .string()
  .trim()
  .toLowerCase()
  .email({ message: "emailInvalid" })
  .max(254, { message: "emailInvalid" });
const password = z
  .string()
  .min(8, { message: "passwordShort" })
  .max(72, { message: "passwordLong" });

export const loginSchema = z.object({
  email,
  password: z
    .string()
    .min(1, { message: "required" })
    .max(72, { message: "passwordLong" }),
  next: z.string().optional(),
});

export const signupSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, { message: "nameShort" })
    .max(120, { message: "nameShort" }),
  email,
  password,
  agree: z.literal(true, { message: "agreeRequired" }),
  /** Where to return after onboarding (e.g. the request a poster's QR code opened). */
  next: z.string().max(300).optional(),
});

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: "passwordMismatch",
    path: ["confirm"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ForgotInput = z.infer<typeof forgotSchema>;
export type ResetInput = z.infer<typeof resetSchema>;

/** Only allow same-site relative redirects (prevents open redirects). */
export function safeNextPath(
  next: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\"))
    return fallback;
  if (/[\r\n]/.test(next)) return fallback;
  return next;
}
