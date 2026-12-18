"use server";

import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { LOCALE_COOKIE, isLocale } from "@/i18n/config";
import {
  authErrorKey,
  fieldErrorsFrom,
  type ActionResult,
} from "@/lib/actions/result";
import {
  forgotSchema,
  loginSchema,
  resetSchema,
  safeNextPath,
  signupSchema,
} from "@/lib/validation/auth";
import type { AppClaims } from "@/lib/auth/claims";

async function siteUrl(): Promise<string> {
  // Prefer configured URL (prevents Host-header injection into email links).
  return publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
}

async function currentLocale(): Promise<"en" | "ta"> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : "en";
}

export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "generic",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error || !data.session) return { ok: false, error: authErrorKey(error) };

  // Record the login (login activity is tracked separately from engagement).
  const { data: claimData } = await supabase.auth.getClaims();
  const claims = claimData?.claims as AppClaims | undefined;
  const ua = (await headers()).get("user-agent") ?? undefined;
  if (claims?.session_id) {
    await supabase.rpc("touch_session", {
      p_auth_session: claims.session_id,
      p_is_login: true,
      p_user_agent: ua,
    });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_done_at, preferred_locale")
    .eq("id", data.user.id)
    .maybeSingle();

  // A language chosen on this device wins (and is saved to the profile);
  // otherwise restore the profile's language on a new device.
  const deviceLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(deviceLocale)) {
    if (deviceLocale !== profile?.preferred_locale) {
      await supabase
        .from("profiles")
        .update({ preferred_locale: deviceLocale })
        .eq("id", data.user.id);
    }
  } else if (profile?.preferred_locale && isLocale(profile.preferred_locale)) {
    (await cookies()).set(LOCALE_COOKIE, profile.preferred_locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  // Admins and staff land on the admin dashboard; volunteers on theirs (or onboarding).
  // An explicit, safe `next` (e.g. a link they were sent) still wins.
  const fallback = claims?.app_staff
    ? "/admin"
    : profile?.onboarding_done_at
      ? "/dashboard"
      : "/onboarding";
  return { ok: true, redirectTo: safeNextPath(parsed.data.next, fallback) };
}

export async function signupAction(
  input: unknown,
): Promise<ActionResult<{ email: string }>> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "generic",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  // Keep a safe return path (local paths only) so a visitor who signed up from a
  // request page comes back to it once their profile is done.
  const back = parsed.data.next ? safeNextPath(parsed.data.next, "") : "";
  const onboardingPath = back
    ? `/onboarding?next=${encodeURIComponent(back)}`
    : "/onboarding";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/callback?next=${encodeURIComponent(onboardingPath)}`,
      // Only harmless metadata — the database trigger ignores anything else and
      // never derives roles or status from it.
      data: {
        full_name: parsed.data.fullName,
        locale: await currentLocale(),
        privacy_accepted: "true",
      },
    },
  });

  if (error) return { ok: false, error: authErrorKey(error) };

  // Email confirmation is off for volunteers: Supabase signs them in straight away.
  // Their account is still "pending" until a coordinator approves it.
  if (data.session) {
    const { data: claimData } = await supabase.auth.getClaims();
    const claims = claimData?.claims as AppClaims | undefined;
    if (claims?.session_id) {
      await supabase.rpc("touch_session", {
        p_auth_session: claims.session_id,
        p_is_login: true,
        p_user_agent: (await headers()).get("user-agent") ?? undefined,
      });
    }
    return {
      ok: true,
      redirectTo: onboardingPath,
      data: { email: parsed.data.email },
    };
  }

  // If confirmation is ever switched back on in Supabase, fall back to "check your email".
  // (Supabase then answers the same way for existing emails, preventing account enumeration.)
  return { ok: true, data: { email: parsed.data.email } };
}

export async function resendVerificationAction(
  email: string,
): Promise<ActionResult> {
  const parsed = forgotSchema.safeParse({ email });
  if (!parsed.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/callback?next=/onboarding`,
    },
  });
  if (error) return { ok: false, error: authErrorKey(error) };
  return { ok: true };
}

export async function forgotPasswordAction(
  input: unknown,
): Promise<ActionResult> {
  const parsed = forgotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "generic",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${await siteUrl()}/auth/callback?next=/reset-password`,
    },
  );
  // Always report success unless rate-limited, so the form can't reveal which emails exist.
  if (error && authErrorKey(error) === "rateLimited")
    return { ok: false, error: "rateLimited" };
  return { ok: true };
}

export async function resetPasswordAction(
  input: unknown,
): Promise<ActionResult> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "generic",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { ok: false, error: "callbackError" };

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) return { ok: false, error: authErrorKey(error) };
  return { ok: true, redirectTo: "/dashboard" };
}

export async function logoutAction(): Promise<ActionResult> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  return { ok: true, redirectTo: "/?signedOut=1" };
}
