import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from "./config";

/**
 * Locale resolution (no URL prefix — keeps shared request links identical for everyone):
 *   1. explicit cookie set by the language switcher
 *   2. Accept-Language header (Tamil if the browser prefers it)
 *   3. default (English)
 */
type Messages = { [key: string]: string | Messages };

function deepMerge(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = out[key];
    out[key] =
      typeof value === "object" && typeof current === "object" ? deepMerge(current, value) : value;
  }
  return out;
}

async function resolveLocale(): Promise<Locale> {
  const cookieValue = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(cookieValue)) return cookieValue;

  const accept = (await headers()).get("accept-language") ?? "";
  if (/^ta\b|,\s*ta\b/i.test(accept)) return "ta";

  return defaultLocale;
}

export default getRequestConfig(async ({ locale: explicit }) => {
  // An explicitly requested locale (e.g. getTranslations({ locale: "ta" })) wins.
  const locale = isLocale(explicit) ? explicit : await resolveLocale();
  const english = (await import("../../messages/en.json")).default as Messages;
  // Tamil is layered on top of English so a missing Tamil key shows English, never a raw key.
  const messages =
    locale === "en"
      ? english
      : deepMerge(english, (await import(`../../messages/${locale}.json`)).default as Messages);
  return {
    locale,
    messages,
    timeZone: "Asia/Kolkata",
    // Missing Tamil keys fall back to the English string instead of crashing the page.
    onError() {},
    getMessageFallback({ key, namespace }) {
      return [namespace, key].filter(Boolean).join(".");
    },
  };
});
