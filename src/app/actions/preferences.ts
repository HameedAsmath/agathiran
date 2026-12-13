"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { COMFORT_COOKIE } from "@/lib/preferences";

const YEAR = 60 * 60 * 24 * 365;

/** Switch interface language. Never touches user-written content. */
export async function setLocaleAction(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: YEAR, sameSite: "lax" });

  // Persist for signed-in users so emails/notifications use the same language.
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) {
      await supabase.from("profiles").update({ preferred_locale: locale }).eq("id", data.claims.sub);
    }
  }
  revalidatePath("/", "layout");
}

export async function setComfortAction(enabled: boolean): Promise<void> {
  (await cookies()).set(COMFORT_COOKIE, enabled ? "large" : "normal", { path: "/", maxAge: YEAR, sameSite: "lax" });
  revalidatePath("/", "layout");
}
