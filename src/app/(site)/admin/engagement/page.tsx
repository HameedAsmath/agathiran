import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight, Filter, Search, Settings2 } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getReferenceData, label } from "@/lib/data/reference";
import { LEVELS, parseReportFilters, REPORT_SORTS, reportRpcArgs, SEGMENTS, type SearchParamsLike } from "@/lib/analytics/report-params";
import { timeAgo } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Badge } from "@/components/ui/badge";
import { EngagementTools } from "@/components/admin/engagement-tools";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 25;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("engagement");
  return { title: t("title"), robots: { index: false } };
}

const LEVEL_STYLE: Record<string, string> = {
  new: "bg-secondary text-foreground",
  active: "bg-primary/15 text-foreground",
  engaged: "bg-primary text-primary-foreground",
  low_engagement: "bg-accent-soft text-foreground border border-accent",
  inactive: "bg-destructive/10 text-foreground border border-destructive/40",
  archived: "bg-muted text-muted-foreground",
};

export default async function EngagementPage({ searchParams }: { searchParams: Promise<SearchParamsLike> }) {
  const user = await requireStaff("/admin/engagement");
  if (!can(user, "analytics.view")) redirect("/admin");
  const [t, locale, sp, reference] = await Promise.all([getTranslations(), getLocale(), searchParams, getReferenceData()]);
  const f = parseReportFilters(sp);
  const supabase = await createClient();
  const [{ data: rows, error }, { data: tags }] = await Promise.all([
    supabase.rpc("volunteer_engagement_report", reportRpcArgs(f, PAGE_SIZE, (f.page - 1) * PAGE_SIZE)),
    supabase.from("tags").select("id, name").is("deleted_at", null).order("name"),
  ]);
  const total = Number(rows?.[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const L = (x: { name_en: string; name_ta: string }) => label(x, locale);
  const districtName = new Map(reference.districts.map((d) => [d.id, L(d)]));
  const activeFilters = f.levels.length + f.districts.length + f.languages.length + f.categories.length + f.tags.length;

  // Current filters as plain params (for links, pagination and export).
  const params: Record<string, string | string[]> = {};
  if (f.q) params.q = f.q;
  if (f.segment !== "all") params.segment = f.segment;
  if (f.levels.length) params.level = f.levels;
  if (f.districts.length) params.district = f.districts.map(String);
  if (f.languages.length) params.lang = f.languages;
  if (f.categories.length) params.category = f.categories.map(String);
  if (f.tags.length) params.tag = f.tags;
  if (f.tagMode !== "all") params.tagMode = f.tagMode;
  if (f.sort !== "last_meaningful_desc") params.sort = f.sort;
  const href = (over: Record<string, string | null>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) for (const val of Array.isArray(v) ? v : [v]) p.append(k, val);
    for (const [k, v] of Object.entries(over)) {
      p.delete(k);
      if (v !== null) p.set(k, v);
    }
    const s = p.toString();
    return `/admin/engagement${s ? `?${s}` : ""}`;
  };
  const when = (d: string | null) => (d ? timeAgo(d, locale) : t("engagement.never"));

  const Check = ({ name, value, checked, children }: { name: string; value: string; checked: boolean; children: React.ReactNode }) => (
    <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2 hover:bg-secondary">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} className="size-5 accent-[var(--primary)]" />
      <span>{children}</span>
    </label>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">{t("engagement.title")}</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">{t("engagement.lead")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <EngagementTools params={params} canExport={can(user, "reports.export")} canRecalculate={can(user, "settings.manage")} />
          {can(user, "settings.manage") ? (
            <Button asChild variant="ghost">
              <Link href="/admin/settings">
                <Settings2 aria-hidden="true" /> {t("engagement.thresholds")}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Quick segments */}
      <nav aria-label={t("engagement.segmentsLabel")} className="-mx-1 overflow-x-auto pb-1">
        <ul className="flex gap-2 px-1">
          {SEGMENTS.map((s) => (
            <li key={s}>
              <Link
                href={href({ segment: s === "all" ? null : s, page: null })}
                aria-current={f.segment === s ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium",
                  f.segment === s ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
                )}
              >
                {t(`engagement.segment.${s}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <form method="get" className="space-y-3" role="search" aria-label={t("engagement.search")}>
        {f.segment !== "all" ? <input type="hidden" name="segment" value={f.segment} /> : null}
        <div className="flex flex-wrap gap-2">
          <label htmlFor="q" className="sr-only">
            {t("engagement.search")}
          </label>
          <Input id="q" name="q" defaultValue={f.q} placeholder={t("engagement.searchPlaceholder")} type="search" className="min-w-0 flex-1" />
          <label htmlFor="sort" className="sr-only">
            {t("engagement.sortLabel")}
          </label>
          <NativeSelect id="sort" name="sort" defaultValue={f.sort} className="w-full">
            {REPORT_SORTS.map((s) => (
              <option key={s} value={s}>
                {t(`engagement.sort.${s}`)}
              </option>
            ))}
          </NativeSelect>
          <Button type="submit">
            <Search aria-hidden="true" /> <span className="hidden sm:inline">{t("admin.search")}</span>
          </Button>
        </div>
        <details className="rounded-xl border bg-card" open={activeFilters > 0}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold">
            <Filter className="size-5" aria-hidden="true" /> {t("admin.filters")}
            {activeFilters ? <Badge>{activeFilters}</Badge> : null}
          </summary>
          <div className="grid gap-5 border-t p-4 md:grid-cols-2 xl:grid-cols-3">
            <fieldset>
              <legend className="mb-1 font-semibold">{t("admin.filter.engagement")}</legend>
              {LEVELS.map((l) => (
                <Check key={l} name="level" value={l} checked={f.levels.includes(l)}>
                  {t(`admin.engagement.${l}`)}
                </Check>
              ))}
            </fieldset>
            <fieldset>
              <legend className="mb-1 font-semibold">{t("onboarding.fields.languages")}</legend>
              {reference.languages.map((l) => (
                <Check key={l.code} name="lang" value={l.code} checked={f.languages.includes(l.code)}>
                  {label(l, locale)}
                </Check>
              ))}
            </fieldset>
            <fieldset>
              <legend className="mb-1 font-semibold">{t("onboarding.fields.categories")}</legend>
              {reference.categories.map((c) => (
                <Check key={c.id} name="category" value={String(c.id)} checked={f.categories.includes(c.id)}>
                  {L(c)}
                </Check>
              ))}
            </fieldset>
            <fieldset>
              <legend className="mb-1 font-semibold">{t("admin.filter.tags")}</legend>
              {(tags ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{t("admin.noTags")}</p> : null}
              {(tags ?? []).map((tag) => (
                <Check key={tag.id} name="tag" value={tag.id} checked={f.tags.includes(tag.id)}>
                  {tag.name}
                </Check>
              ))}
              {(tags ?? []).length > 1 ? (
                <div className="mt-2">
                  <label htmlFor="tagMode" className="text-sm font-medium">
                    {t("admin.filter.tagMode")}
                  </label>
                  <NativeSelect id="tagMode" name="tagMode" defaultValue={f.tagMode}>
                    <option value="all">{t("admin.filter.tagAll")}</option>
                    <option value="any">{t("admin.filter.tagAny")}</option>
                  </NativeSelect>
                </div>
              ) : null}
            </fieldset>
            <fieldset className="md:col-span-2">
              <legend className="mb-1 font-semibold">{t("onboarding.fields.district")}</legend>
              <div className="grid max-h-60 grid-cols-1 overflow-y-auto sm:grid-cols-2">
                {reference.districts.map((d) => (
                  <Check key={d.id} name="district" value={String(d.id)} checked={f.districts.includes(d.id)}>
                    {L(d)}
                  </Check>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="flex flex-wrap gap-2 border-t p-4">
            <Button type="submit">{t("analytics.filter.apply")}</Button>
            <Button asChild variant="ghost">
              <Link href="/admin/engagement">{t("engagement.clear")}</Link>
            </Button>
          </div>
        </details>
      </form>

      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 p-4">
          {t("analytics.loadFailed")}
        </p>
      ) : null}
      <p role="status" className="font-medium">
        {t("engagement.count", { count: total })}
      </p>

      {/* Phones: cards */}
      <ul className="space-y-3 md:hidden">
        {(rows ?? []).map((r) => (
          <li key={r.user_id} className="rounded-xl border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <Link href={`/admin/users/${r.user_id}`} className="font-semibold underline-offset-4 hover:underline">
                {r.full_name || t("engagement.noName")}
              </Link>
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", LEVEL_STYLE[r.engagement_level])}>
                {t(`admin.engagement.${r.engagement_level}`)}
              </span>
            </div>
            {r.district_id ? <p className="text-sm text-muted-foreground">{districtName.get(r.district_id)}</p> : null}
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted-foreground">{t("engagement.col.lastVisit")}</dt>
              <dd>{when(r.last_seen_at ?? r.last_login_at)}</dd>
              <dt className="text-muted-foreground">{t("engagement.col.lastContribution")}</dt>
              <dd>{when(r.last_meaningful_at)}</dd>
              <dt className="text-muted-foreground">{t("engagement.col.offers")}</dt>
              <dd className="tabular-nums">{r.interests_total}</dd>
              <dt className="text-muted-foreground">{t("engagement.col.completed")}</dt>
              <dd className="tabular-nums">{r.assignments_completed}</dd>
              <dt className="text-muted-foreground">{t("engagement.col.withdrawals")}</dt>
              <dd className="tabular-nums">{r.withdrawals_total}</dd>
            </dl>
          </li>
        ))}
      </ul>

      {/* Larger screens: table */}
      <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{t("engagement.title")}</caption>
          <thead className="border-b bg-secondary/50">
            <tr>
              <th scope="col" className="px-4 py-3">{t("engagement.col.name")}</th>
              <th scope="col" className="px-4 py-3">{t("engagement.col.level")}</th>
              <th scope="col" className="px-4 py-3">{t("engagement.col.lastVisit")}</th>
              <th scope="col" className="px-4 py-3">{t("engagement.col.visits30")}</th>
              <th scope="col" className="px-4 py-3">{t("engagement.col.lastContribution")}</th>
              <th scope="col" className="px-4 py-3 text-right">{t("engagement.col.offers")}</th>
              <th scope="col" className="px-4 py-3 text-right">{t("engagement.col.accepted")}</th>
              <th scope="col" className="px-4 py-3 text-right">{t("engagement.col.completed")}</th>
              <th scope="col" className="px-4 py-3 text-right">{t("engagement.col.withdrawals")}</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r) => (
              <tr key={r.user_id} className="border-b last:border-0">
                <th scope="row" className="px-4 py-3 font-medium">
                  <Link href={`/admin/users/${r.user_id}`} className="underline-offset-4 hover:underline">
                    {r.full_name || t("engagement.noName")}
                  </Link>
                  {r.district_id ? <span className="block text-xs font-normal text-muted-foreground">{districtName.get(r.district_id)}</span> : null}
                </th>
                <td className="px-4 py-3">
                  <span className={cn("whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", LEVEL_STYLE[r.engagement_level])}>
                    {t(`admin.engagement.${r.engagement_level}`)}
                  </span>
                </td>
                <td className="px-4 py-3">{when(r.last_seen_at ?? r.last_login_at)}</td>
                <td className="px-4 py-3 tabular-nums">{r.sessions_30d}</td>
                <td className="px-4 py-3">{when(r.last_meaningful_at)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{r.interests_total}</td>
                <td className="px-4 py-3 text-right tabular-nums">{r.allocations_accepted}</td>
                <td className="px-4 py-3 text-right tabular-nums">{r.assignments_completed}</td>
                <td className="px-4 py-3 text-right tabular-nums">{r.withdrawals_total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total === 0 && !error ? <p className="text-muted-foreground">{t("engagement.empty")}</p> : null}

      {pages > 1 ? (
        <nav aria-label={t("admin.pagination")} className="flex items-center justify-between gap-2">
          {f.page > 1 ? (
            <Button asChild variant="outline">
              <Link href={href({ page: String(f.page - 1) })}>
                <ChevronLeft aria-hidden="true" /> {t("admin.previous")}
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">{t("admin.pageOf", { page: f.page, pages })}</span>
          {f.page < pages ? (
            <Button asChild variant="outline">
              <Link href={href({ page: String(f.page + 1) })}>
                {t("admin.next")} <ChevronRight aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
