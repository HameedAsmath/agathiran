/** Date/time formatting in Indian time, in the interface language. */

const TZ = "Asia/Kolkata";

function intlLocale(locale: string): string {
  return locale === "ta" ? "ta-IN" : "en-IN";
}

/** "15 Dec" / "15 – 19 Dec" / "28 Dec – 3 Jan". Input dates are ISO yyyy-mm-dd. */
export function formatDateRange(first: string | null, last: string | null, locale: string): string {
  if (!first) return "";
  const fmt = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: TZ });
  const a = new Date(`${first}T00:00:00+05:30`);
  if (!last || last === first) {
    return new Intl.DateTimeFormat(intlLocale(locale), {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: TZ,
    }).format(a);
  }
  const b = new Date(`${last}T00:00:00+05:30`);
  return fmt.formatRange(a, b);
}

/** "10:00" → "10 am" (en) / "காலை 10" (ta). */
export function formatTime(time: string | null, locale: string): string {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);
  const d = new Date(Date.UTC(2000, 0, 1, h - 5, (m ?? 0) - 30));
  return new Intl.DateTimeFormat(intlLocale(locale), {
    hour: "numeric",
    minute: m ? "2-digit" : undefined,
    timeZone: TZ,
  }).format(d);
}
