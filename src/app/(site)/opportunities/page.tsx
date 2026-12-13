import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, Filter, MapPin, Search, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getReferenceData, label } from "@/lib/data/reference";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CategoryIcon } from "@/components/brand/category-icon";
import { formatDateRange } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("opportunities");
  return { title: t("title"), description: t("lead") };
}

type SP = Record<string, string | string[] | undefined>;
const many = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const PAGE = 24;

/** Public listing with filters. Anonymous-safe: only published, upcoming requests. */
export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const [t, locale, sp, reference] = await Promise.all([getTranslations(), getLocale(), searchParams, getReferenceData()]);
  const categories = many(sp.category).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const district = Number(one(sp.district)) || null;
  const language = /^[a-z]{2,3}$/.test(one(sp.lang)) ? one(sp.lang) : null;
  const from = /^\d{4}-\d{2}-\d{2}$/.test(one(sp.from)) ? one(sp.from) : null;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(one(sp.to)) ? one(sp.to) : null;
  const q = one(sp.q).slice(0, 80);
  const urgent = one(sp.urgent) === "1";
  const page = Math.max(1, Number(one(sp.page)) || 1);

  let rows: Array<{
    id: string; slug: string; title: string; category_key: string; category_en: string; category_ta: string; district_en: string | null; district_ta: string | null;
    city: string | null; place_name: string | null; urgency: string; first_date: string | null; last_date: string | null; date_count: number; spots_open: number; total_count: number;
  }> = [];
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("search_public_requests", {
      p_category_ids: categories.length ? categories : undefined,
      p_district_ids: district ? [district] : undefined,
      p_language: language ?? undefined,
      p_from: from ?? (to ? new Date().toISOString().slice(0, 10) : undefined),
      p_to: to ?? undefined,
      p_query: q || undefined,
      p_urgent_only: urgent,
      p_limit: PAGE,
      p_offset: (page - 1) * PAGE,
    });
    rows = data ?? [];
  }
  const total = Number(rows[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const active = categories.length + (district ? 1 : 0) + (language ? 1 : 0) + (from || to ? 1 : 0) + (urgent ? 1 : 0);
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) for (const val of many(v)) if (k !== "page" && val) params.append(k, val);
    params.set("page", String(p));
    return `/opportunities?${params}`;
  };

  return (
    <div className="container-page space-y-6 py-10">
      <div>
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("opportunities.title")}</h1>
        <p className="mt-2 max-w-2xl text-lg text-muted-foreground">{t("opportunities.lead")}</p>
      </div>

      <form method="get" role="search" aria-label={t("opportunities.searchLabel")} className="space-y-3">
        <div className="flex gap-2">
          <label htmlFor="oq" className="sr-only">
            {t("opportunities.searchLabel")}
          </label>
          <Input id="oq" name="q" type="search" defaultValue={q} placeholder={t("opportunities.searchPlaceholder")} />
          <Button type="submit">
            <Search aria-hidden="true" /> <span className="hidden sm:inline">{t("admin.search")}</span>
          </Button>
        </div>
        <details className="rounded-xl border bg-card" open={active > 0}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold">
            <Filter className="size-5" aria-hidden="true" /> {t("admin.filters")} {active ? <Badge>{active}</Badge> : null}
          </summary>
          <div className="grid gap-4 border-t p-4 md:grid-cols-2 lg:grid-cols-4">
            <fieldset className="md:col-span-2 lg:col-span-4">
              <legend className="mb-2 font-semibold">{t("onboarding.fields.categories")}</legend>
              <div className="flex flex-wrap gap-2">
                {reference.categories.map((c) => (
                  <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                    <input type="checkbox" name="category" value={c.id} defaultChecked={categories.includes(c.id)} className="size-4 accent-[var(--primary)]" />
                    <CategoryIcon categoryKey={c.key} className="size-4 text-primary" />
                    {label(c, locale)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="o-district" className="font-semibold">
                {t("onboarding.fields.district")}
              </label>
              <NativeSelect id="o-district" name="district" defaultValue={district ? String(district) : ""}>
                <option value="">{t("admin.filter.any")}</option>
                {reference.districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {label(d, locale)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <label htmlFor="o-lang" className="font-semibold">
                {t("requestForm.writingLanguage")}
              </label>
              <NativeSelect id="o-lang" name="lang" defaultValue={language ?? ""}>
                <option value="">{t("admin.filter.any")}</option>
                {reference.languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {label(l, locale)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <label htmlFor="o-from" className="font-semibold">
                {t("opportunities.from")}
              </label>
              <Input id="o-from" name="from" type="date" defaultValue={from ?? ""} />
            </div>
            <div>
              <label htmlFor="o-to" className="font-semibold">
                {t("opportunities.to")}
              </label>
              <Input id="o-to" name="to" type="date" defaultValue={to ?? ""} />
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium">
              <input type="checkbox" name="urgent" value="1" defaultChecked={urgent} className="size-5 accent-[var(--primary)]" />
              {t("opportunities.urgentOnly")}
            </label>
          </div>
          <div className="flex gap-2 border-t p-4">
            <Button type="submit">{t("admin.applyFilters")}</Button>
            <Button asChild variant="ghost">
              <Link href="/opportunities">{t("admin.clearFilters")}</Link>
            </Button>
          </div>
        </details>
      </form>

      <p role="status" className="font-medium">
        {t("opportunities.count", { count: total })}
      </p>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card p-8 text-center text-lg">{active || q ? t("opportunities.noMatch") : t("opportunities.empty")}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <li key={r.id} className="relative flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm transition-shadow focus-within:shadow-md hover:shadow-md">
              <div className="flex flex-wrap gap-2">
                <Badge>
                  <CategoryIcon categoryKey={r.category_key} />
                  {locale === "ta" ? r.category_ta : r.category_en}
                </Badge>
                {r.urgency === "urgent" ? <Badge variant="urgent">⚠ {t("landing.urgent")}</Badge> : null}
              </div>
              <h2 className="font-sans text-lg font-semibold">
                {/* The whole card is clickable via this link's ::after overlay. */}
                <Link href={`/opportunities/${r.slug}`} className="after:absolute after:inset-0 after:rounded-xl">
                  {r.title}
                </Link>
              </h2>
              <p className="flex items-center gap-2 text-muted-foreground">
                <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                {formatDateRange(r.first_date, r.last_date, locale)}
                {r.date_count > 1 ? ` · ${t("requestAdmin.days", { count: r.date_count })}` : ""}
              </p>
              {r.place_name || r.city || r.district_en ? (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="size-4 shrink-0" aria-hidden="true" />
                  {[r.place_name, r.city ?? (locale === "ta" ? r.district_ta : r.district_en)].filter(Boolean).join(", ")}
                </p>
              ) : null}
              <p className="mt-auto flex items-center gap-2 font-semibold text-primary">
                <Users className="size-4" aria-hidden="true" />
                {r.spots_open > 0 ? t("opportunities.spotsOpen", { count: r.spots_open }) : t("opportunities.full")}
              </p>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 ? (
        <nav aria-label={t("admin.pagination")} className="flex items-center justify-between">
          {page > 1 ? (
            <Button asChild variant="outline">
              <Link href={pageHref(page - 1)}>{t("admin.previous")}</Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-sm">{t("admin.pageOf", { page, pages })}</span>
          {page < pages ? (
            <Button asChild variant="outline">
              <Link href={pageHref(page + 1)}>{t("admin.next")}</Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
