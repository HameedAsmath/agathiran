import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, Clock, MapPin, Backpack, Info } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/brand/category-icon";
import { formatDateRange, formatTime } from "@/lib/format";

type Detail = {
  id: string;
  title: string;
  description: string | null;
  city: string | null;
  area: string | null;
  place_name: string | null;
  maps_url: string | null;
  what_to_bring: string | null;
  public_note: string | null;
  urgency: "normal" | "high" | "urgent";
  volunteers_needed: number;
  default_start_time: string | null;
  default_end_time: string | null;
  assistance_categories: { key: string; name_en: string; name_ta: string } | null;
  request_dates: Array<{
    id: string;
    on_date: string;
    start_time: string | null;
    end_time: string | null;
    subject: string | null;
    volunteers_needed: number | null;
    status: string;
  }>;
};

async function load(slug: string): Promise<Detail | null> {
  if (!isSupabaseConfigured() || !/^[a-z0-9]{6,20}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("requests")
    .select(
      "id, title, description, city, area, place_name, maps_url, what_to_bring, public_note, urgency, volunteers_needed, " +
        "default_start_time, default_end_time, assistance_categories(key, name_en, name_ta), " +
        "request_dates(id, on_date, start_time, end_time, subject, volunteers_needed, status)",
    )
    .eq("slug", slug)
    .eq("status", "published")
    .is("deleted_at", null)
    .maybeSingle()
    .overrideTypes<Detail, { merge: false }>();
  return data ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await load((await params).slug);
  return r ? { title: r.title, description: r.public_note ?? r.description ?? undefined } : {};
}

export default async function OpportunityDetail({ params }: { params: Promise<{ slug: string }> }) {
  const r = await load((await params).slug);
  if (!r) notFound();
  const t = await getTranslations();
  const locale = await getLocale();
  const dates = r.request_dates.filter((d) => d.status !== "cancelled").sort((a, b) => a.on_date.localeCompare(b.on_date));

  return (
    <article className="container-page max-w-3xl space-y-6 py-10">
      <div className="flex flex-wrap gap-2">
        {r.assistance_categories ? (
          <Badge>
            <CategoryIcon categoryKey={r.assistance_categories.key} />
            {locale === "ta" ? r.assistance_categories.name_ta : r.assistance_categories.name_en}
          </Badge>
        ) : null}
        {r.urgency === "urgent" ? <Badge variant="urgent">⚠ {t("landing.urgent")}</Badge> : null}
      </div>
      <h1 className="text-3xl font-semibold sm:text-4xl">{r.title}</h1>
      {r.description ? <p className="whitespace-pre-line text-lg">{r.description}</p> : null}

      <section aria-label={t("landing.upcomingTitle")} className="rounded-xl border bg-card">
        <ul className="divide-y">
          {dates.map((d) => (
            <li key={d.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:gap-4">
              <span className="flex items-center gap-2 font-semibold">
                <CalendarDays className="size-5 text-primary" aria-hidden="true" />
                {formatDateRange(d.on_date, d.on_date, locale)}
              </span>
              {d.start_time ?? r.default_start_time ? (
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="size-4" aria-hidden="true" />
                  {formatTime(d.start_time ?? r.default_start_time, locale)}
                  {d.end_time ?? r.default_end_time ? ` – ${formatTime(d.end_time ?? r.default_end_time, locale)}` : ""}
                </span>
              ) : null}
              {d.subject ? <span className="text-muted-foreground">{d.subject}</span> : null}
              <span className="font-medium text-primary sm:ml-auto">
                {t("landing.volunteersNeeded", { count: d.volunteers_needed ?? r.volunteers_needed })}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {r.place_name || r.city ? (
        <p className="flex items-start gap-2 text-lg">
          <MapPin className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {[r.place_name, r.area, r.city].filter(Boolean).join(", ")}
            {r.maps_url ? (
              <>
                {" · "}
                <a href={r.maps_url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
                  Google Maps
                </a>
              </>
            ) : null}
          </span>
        </p>
      ) : null}
      {r.what_to_bring ? (
        <p className="flex items-start gap-2 text-lg">
          <Backpack className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
          {r.what_to_bring}
        </p>
      ) : null}
      {r.public_note ? (
        <p className="flex items-start gap-2 rounded-xl bg-accent-soft p-4 text-lg">
          <Info className="mt-1 size-5 shrink-0" aria-hidden="true" />
          {r.public_note}
        </p>
      ) : null}

      <div className="sticky bottom-4 rounded-xl border bg-card p-4 shadow-lg">
        <p className="mb-3 text-muted-foreground">{t("opportunities.detailComing")}</p>
        <Button asChild size="lg" className="w-full">
          <Link href={`/login?next=/opportunities`}>{t("opportunities.loginToHelp")}</Link>
        </Button>
      </div>
    </article>
  );
}
