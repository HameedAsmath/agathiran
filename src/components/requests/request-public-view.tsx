import { getTranslations } from "next-intl/server";
import { AlertTriangle, Backpack, CalendarDays, Clock, DoorClosed, Info, MapPin, ScrollText, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/brand/category-icon";
import { formatDateRange, formatTime } from "@/lib/format";

export type PublicRequestView = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: { key: string; name_en: string; name_ta: string } | null;
  urgency: "normal" | "high" | "urgent";
  service_mode: string;
  place_name: string | null;
  area: string | null;
  city: string | null;
  district: { name_en: string; name_ta: string } | null;
  maps_url: string | null;
  default_start_time: string | null;
  default_end_time: string | null;
  default_arrival_time: string | null;
  default_gate_close_time: string | null;
  time_notes: string | null;
  class_course: string | null;
  exam_name: string | null;
  exam_type: string | null;
  exam_rules: string | null;
  travel_from: string | null;
  travel_to: string | null;
  travel_mode: string | null;
  pages_or_material: string | null;
  what_to_bring: string | null;
  public_note: string | null;
  special_instructions: string | null;
  volunteers_needed: number;
  preferred_gender: string | null;
  trusted_only: boolean;
  writing_language: string | null;
  dates: Array<{ id: string; on_date: string; start_time: string | null; end_time: string | null; subject: string | null; writing_language: string | null; volunteers_needed: number | null; note: string | null; status: string }>;
};

export const PUBLIC_REQUEST_SELECT =
  "id, slug, title, description, urgency, service_mode, place_name, area, city, maps_url, default_start_time, default_end_time, " +
  "default_arrival_time, default_gate_close_time, time_notes, class_course, exam_name, exam_type, exam_rules, travel_from, travel_to, travel_mode, " +
  "pages_or_material, what_to_bring, public_note, special_instructions, volunteers_needed, preferred_gender, trusted_only, writing_language, " +
  "category:assistance_categories(key, name_en, name_ta), district:districts(name_en, name_ta), " +
  "dates:request_dates(id, on_date, start_time, end_time, subject, writing_language, volunteers_needed, note, status)";

/** Exactly what a volunteer sees. Never includes private beneficiary details. */
export async function RequestPublicView({ r, locale, languages }: { r: PublicRequestView; locale: string; languages: Array<{ code: string; name_en: string; name_ta: string }> }) {
  const t = await getTranslations();
  const L = (o: { name_en: string; name_ta: string }) => (locale === "ta" ? o.name_ta : o.name_en);
  const lang = (code: string | null) => {
    const l = languages.find((x) => x.code === code);
    return l ? L(l) : null;
  };
  const dates = r.dates.filter((d) => d.status !== "cancelled").sort((a, b) => a.on_date.localeCompare(b.on_date));
  const facts: Array<[string, string | null]> = [
    [t("requestForm.fields.class_course"), r.class_course],
    [t("requestForm.fields.exam_name"), r.exam_name],
    [t("requestForm.fields.exam_type"), r.exam_type],
    [t("requestForm.writingLanguage"), lang(r.writing_language)],
    [t("requestForm.fields.travel_from"), r.travel_from],
    [t("requestForm.fields.travel_to"), r.travel_to],
    [t("requestForm.fields.travel_mode"), r.travel_mode],
    [t("requestForm.fields.pages_or_material"), r.pages_or_material],
    [t("requestForm.serviceMode"), r.service_mode !== "in_person" ? t(`requestForm.mode.${r.service_mode}`) : null],
    [t("requestForm.preferredGender"), r.preferred_gender && r.preferred_gender !== "any" ? t(`requestForm.gender${r.preferred_gender === "female" ? "Female" : "Male"}`) : null],
  ];

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {r.category ? (
          <Badge>
            <CategoryIcon categoryKey={r.category.key} /> {L(r.category)}
          </Badge>
        ) : null}
        {r.urgency === "urgent" ? <Badge variant="urgent">⚠ {t("landing.urgent")}</Badge> : null}
        {r.trusted_only ? <Badge variant="accent">{t("requestView.verifiedOnly")}</Badge> : null}
      </div>
      <h1 className="text-3xl font-semibold sm:text-4xl">{r.title}</h1>
      {r.description ? <p className="whitespace-pre-line text-lg">{r.description}</p> : null}

      <section aria-labelledby={`dates-${r.id}`} className="rounded-2xl border bg-card">
        <h2 id={`dates-${r.id}`} className="flex items-center gap-2 border-b px-4 py-3 font-sans text-lg font-semibold">
          <CalendarDays className="size-5 text-primary" aria-hidden="true" /> {t("requestView.when", { count: dates.length })}
        </h2>
        <ul className="divide-y">
          {dates.map((d) => {
            const start = d.start_time ?? r.default_start_time;
            const end = d.end_time ?? r.default_end_time;
            return (
              <li key={d.id} className="space-y-1.5 p-4">
                {/* Line 1: the date, and how many volunteers are needed (wraps under on narrow screens) */}
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="font-semibold">{formatDateRange(d.on_date, d.on_date, locale)}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-primary">
                    <Users className="size-4" aria-hidden="true" /> {t("landing.volunteersNeeded", { count: d.volunteers_needed ?? r.volunteers_needed })}
                  </span>
                </div>
                {/* Line 2: time · subject · language — each piece stays whole and wraps as a unit */}
                {start || d.subject || lang(d.writing_language) ? (
                  <ul className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground [&>li+li]:before:mr-2 [&>li+li]:before:content-['·']">
                    {start ? (
                      <li className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="size-4" aria-hidden="true" /> {formatTime(start, locale)}
                        {end ? ` – ${formatTime(end, locale)}` : ""}
                      </li>
                    ) : null}
                    {d.subject ? <li>{d.subject}</li> : null}
                    {lang(d.writing_language) ? <li>{t("requestView.writeIn", { language: lang(d.writing_language) ?? "" })}</li> : null}
                  </ul>
                ) : null}
                {d.note ? <p className="text-sm">{d.note}</p> : null}
              </li>
            );
          })}
        </ul>
        {r.default_arrival_time || r.default_gate_close_time || r.time_notes ? (
          <div className="space-y-1 border-t px-4 py-3 text-sm">
            {r.default_arrival_time ? <p>{t("requestView.reachBy", { time: formatTime(r.default_arrival_time, locale) })}</p> : null}
            {r.default_gate_close_time ? (
              <p className="flex items-center gap-1">
                <DoorClosed className="size-4" aria-hidden="true" /> {t("requestView.gateCloses", { time: formatTime(r.default_gate_close_time, locale) })}
              </p>
            ) : null}
            {r.time_notes ? <p>{r.time_notes}</p> : null}
          </div>
        ) : null}
      </section>

      {r.place_name || r.city || r.area ? (
        <p className="flex items-start gap-2 text-lg">
          <MapPin className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {[r.place_name, r.area, r.city ?? (r.district ? L(r.district) : null)].filter(Boolean).join(", ")}
            {r.maps_url ? (
              <>
                {" · "}
                <a href={r.maps_url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
                  {t("requestView.openMap")}
                </a>
              </>
            ) : null}
          </span>
        </p>
      ) : null}

      {facts.some(([, v]) => v) ? (
        <dl className="grid gap-x-6 gap-y-2 rounded-2xl border bg-card p-4 sm:grid-cols-2">
          {facts
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm font-semibold text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
      ) : null}

      {r.exam_rules ? (
        <p className="flex items-start gap-2 rounded-xl border p-4">
          <ScrollText className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <strong>{t("requestForm.fields.exam_rules")}: </strong>
            {r.exam_rules}
          </span>
        </p>
      ) : null}
      {r.what_to_bring ? (
        <p className="flex items-start gap-2 text-lg">
          <Backpack className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <strong>{t("requestForm.whatToBring")}: </strong>
            {r.what_to_bring}
          </span>
        </p>
      ) : null}
      {r.special_instructions ? (
        <p className="flex items-start gap-2 rounded-xl border border-warning/50 bg-warning/10 p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" /> {r.special_instructions}
        </p>
      ) : null}
      {r.public_note ? (
        <p className="flex items-start gap-2 rounded-xl bg-accent-soft p-4 text-lg">
          <Info className="mt-1 size-5 shrink-0" aria-hidden="true" /> {r.public_note}
        </p>
      ) : null}
    </article>
  );
}
