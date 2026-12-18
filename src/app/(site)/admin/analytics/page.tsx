import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarRange,
} from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getReferenceData, label } from "@/lib/data/reference";
import {
  parseRange,
  type SearchParamsLike,
} from "@/lib/analytics/report-params";
import { todayIST } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  BarList,
  FigureList,
  MonthColumns,
  StatGrid,
} from "@/components/admin/analytics";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("analytics");
  return { title: t("title"), robots: { index: false } };
}

type Named = {
  id: number;
  name_en: string;
  name_ta: string;
  requests: number;
  completed: number;
};
type Overview = {
  range: { from: string; to: string };
  scoped: boolean;
  users: Record<
    | "total"
    | "volunteers"
    | "pending"
    | "active"
    | "engaged"
    | "new"
    | "low"
    | "inactive"
    | "archived"
    | "joined_in_range",
    number
  > & { staff: number | null };
  requests: Record<
    | "draft"
    | "published"
    | "upcoming"
    | "partial"
    | "unfilled"
    | "full"
    | "urgent"
    | "awaiting"
    | "past"
    | "completed"
    | "not_completed"
    | "cancelled"
    | "in_range"
    | "new_7d"
    | "pending_interests",
    number
  >;
  volunteering: Record<
    "showed_interest" | "allocated" | "completed" | "withdrew" | "never",
    number
  >;
  activity: Record<
    | "logins"
    | "people_logged_in"
    | "people_contributing"
    | "meaningful_actions"
    | "interests"
    | "assignments_completed"
    | "people_helped"
    | "shares",
    number
  >;
  by_category: Named[];
  by_district: Named[];
  trend: Array<{
    month: string;
    requests: number;
    completed: number;
    interests: number;
  }>;
  attention: Array<{
    request_id: string;
    title: string;
    urgency: string;
    on_date: string;
    days: number;
    needed: number;
    filled: number;
    interested: number;
    category_en: string;
    category_ta: string;
    place: string | null;
    place_ta: string | null;
  }>;
};

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsLike>;
}) {
  const user = await requireStaff("/admin/analytics");
  if (!can(user, "analytics.view")) redirect("/admin");
  const [t, locale, sp, reference] = await Promise.all([
    getTranslations(),
    getLocale(),
    searchParams,
    getReferenceData(),
  ]);
  const range = parseRange(sp, todayIST());
  const district = Number(sp.district) || undefined;
  const category = Number(sp.category) || undefined;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("analytics_overview", {
    p_from: range.from,
    p_to: range.to,
    p_district: district,
    p_category: category,
  });
  if (error || !data) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-semibold">{t("analytics.title")}</h1>
        <p role="alert" className="rounded-xl bg-destructive/10 p-4">
          {t("analytics.loadFailed")}
        </p>
        <Button asChild variant="outline">
          <Link href="/admin/analytics">{t("analytics.reset")}</Link>
        </Button>
      </div>
    );
  }
  const o = data as unknown as Overview;
  const L = (x: { name_en: string; name_ta: string }) => label(x, locale);
  const dateFmt = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const monthFmt = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { month: "short", timeZone: "UTC" },
  );
  const fmtDay = (d: string) => dateFmt.format(new Date(`${d}T00:00:00Z`));
  const hasTrend = o.trend.some(
    (m) => m.requests + m.interests + m.completed > 0,
  );
  const months = o.trend.map((m) => ({
    ...m,
    label: monthFmt.format(new Date(`${m.month}-01T00:00:00Z`)),
  }));
  const report = (segment: string) =>
    `/admin/engagement?segment=${segment}${district ? `&district=${district}` : ""}`;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">{t("analytics.title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("analytics.lead")}</p>
      </div>

      {/* Filters: one row, applies to the whole page */}
      <form
        method="get"
        className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 sm:items-end 2xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
      >
        <div>
          <label htmlFor="range" className="mb-1 block text-sm font-medium">
            {t("analytics.filter.period")}
          </label>
          <NativeSelect
            id="range"
            name="range"
            defaultValue={range.preset === "custom" ? "custom" : range.preset}
          >
            <option value="30">{t("analytics.filter.last30")}</option>
            <option value="90">{t("analytics.filter.last90")}</option>
            <option value="365">{t("analytics.filter.last365")}</option>
            <option value="custom">{t("analytics.filter.custom")}</option>
          </NativeSelect>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="from" className="mb-1 block text-sm font-medium">
              {t("analytics.filter.from")}
            </label>
            <Input
              id="from"
              name="from"
              type="date"
              defaultValue={range.from}
            />
          </div>
          <div>
            <label htmlFor="to" className="mb-1 block text-sm font-medium">
              {t("analytics.filter.to")}
            </label>
            <Input id="to" name="to" type="date" defaultValue={range.to} />
          </div>
        </div>
        <div>
          <label htmlFor="district" className="mb-1 block text-sm font-medium">
            {t("analytics.filter.district")}
          </label>
          <NativeSelect
            id="district"
            name="district"
            defaultValue={district ? String(district) : ""}
          >
            <option value="">
              {o.scoped
                ? t("analytics.filter.myDistricts")
                : t("analytics.filter.allDistricts")}
            </option>
            {reference.districts.map((d) => (
              <option key={d.id} value={d.id}>
                {L(d)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label htmlFor="category" className="mb-1 block text-sm font-medium">
            {t("analytics.filter.kind")}
          </label>
          <NativeSelect
            id="category"
            name="category"
            defaultValue={category ? String(category) : ""}
          >
            <option value="">{t("analytics.filter.allKinds")}</option>
            {reference.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {L(c)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit">{t("analytics.filter.apply")}</Button>
      </form>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <CalendarRange className="size-4" aria-hidden="true" />
        {t("analytics.showing", {
          from: fmtDay(o.range.from),
          to: fmtDay(o.range.to),
        })}
        {range.preset !== "custom" && (sp.from || sp.to)
          ? ` · ${t("analytics.customHint")}`
          : ""}
      </p>

      {/* Headline numbers for the chosen period */}
      <StatGrid
        className="sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-4"
        stats={[
          {
            label: t("analytics.headline.requests"),
            value: o.requests.in_range,
            href: "/admin/requests",
          },
          {
            label: t("analytics.headline.volunteersHelped"),
            value: o.volunteering.completed,
            href: report("completed"),
          },
          {
            label: t("analytics.headline.timesHelped"),
            value: o.activity.assignments_completed,
          },
          {
            label: t("analytics.headline.peopleHelped"),
            value: o.activity.people_helped,
          },
        ]}
      />

      {/* Needs attention — only when an upcoming date is short of volunteers */}
      {o.attention.length ? (
        <section aria-labelledby="attention-title" className="space-y-3">
          <h2
            id="attention-title"
            className="flex items-center gap-2 font-sans text-xl font-semibold"
          >
            <AlertTriangle
              className="size-5 text-accent-foreground"
              aria-hidden="true"
            />{" "}
            {t("analytics.attention.title")}
          </h2>
          <ul className="space-y-2">
            {o.attention.map((a) => (
              <li key={`${a.request_id}-${a.on_date}`}>
                <Link
                  href={`/admin/requests/${a.request_id}/allocate?date=${a.on_date}`}
                  className={`flex items-start gap-3 rounded-xl border p-4 hover:shadow-md ${a.days <= 2 || a.urgency === "urgent" ? "border-destructive/60 bg-destructive/5" : "border-accent bg-accent-soft"}`}
                >
                  <CalendarClock
                    className="mt-0.5 size-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="flex-1">
                    <span className="block font-semibold">
                      {t("analytics.attention.line", {
                        kind: locale === "ta" ? a.category_ta : a.category_en,
                        place: (locale === "ta" ? a.place_ta : a.place) ?? "—",
                        days: a.days,
                      })}
                    </span>
                    <span className="block text-sm">
                      {t("analytics.attention.filled", {
                        filled: a.filled,
                        needed: a.needed,
                      })}{" "}
                      ·{" "}
                      {t("analytics.attention.offers", { count: a.interested })}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {a.title} · {fmtDay(a.on_date)}
                    </span>
                  </span>
                  <ArrowRight
                    className="mt-0.5 size-5 shrink-0"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Three short lists — zeros are hidden */}
      <div className="grid gap-4 lg:grid-cols-3">
        <FigureList
          title={t("analytics.requests.title")}
          empty={t("analytics.nothingYet")}
          note={t("analytics.requests.note")}
          rows={[
            {
              label: t("analytics.requests.upcoming"),
              value: o.requests.upcoming,
              href: "/admin/requests?tab=published",
            },
            {
              label: t("analytics.requests.unfilled"),
              value: o.requests.unfilled,
              href: "/admin/requests?tab=published",
              attention: true,
            },
            {
              label: t("analytics.requests.partial"),
              value: o.requests.partial,
              href: "/admin/requests?tab=published",
              attention: true,
            },
            {
              label: t("analytics.requests.urgent"),
              value: o.requests.urgent,
              href: "/admin/requests?tab=published",
              attention: true,
            },
            {
              label: t("analytics.requests.full"),
              value: o.requests.full,
              href: "/admin/requests?tab=published",
            },
            {
              label: t("analytics.requests.awaiting"),
              value: o.requests.awaiting,
              href: "/admin/requests?tab=awaiting_completion",
              attention: true,
            },
            {
              label: t("analytics.requests.draft"),
              value: o.requests.draft,
              href: "/admin/requests?tab=draft",
            },
            {
              label: `${t("analytics.requests.completed")} · ${t("analytics.inPeriod")}`,
              value: o.requests.completed,
              href: "/admin/requests?tab=closed",
            },
            {
              label: `${t("analytics.requests.notCompleted")} · ${t("analytics.inPeriod")}`,
              value: o.requests.not_completed,
              href: "/admin/requests?tab=closed",
            },
            {
              label: `${t("analytics.requests.cancelled")} · ${t("analytics.inPeriod")}`,
              value: o.requests.cancelled,
              href: "/admin/requests?tab=closed",
            },
          ]}
        />
        <FigureList
          title={t("analytics.people.volunteersTitle")}
          empty={t("analytics.nothingYet")}
          rows={[
            {
              label: t("analytics.people.active"),
              value: o.users.active,
              href: report("active"),
            },
            {
              label: t("analytics.people.new"),
              value: o.users.new,
              href: "/admin/engagement?level=new",
            },
            {
              label: t("analytics.people.pending"),
              value: o.users.pending,
              href: "/admin/users?status=pending",
              attention: true,
            },
            {
              label: t("analytics.people.low"),
              value: o.users.low,
              href: "/admin/engagement?level=low_engagement",
            },
            {
              label: t("analytics.people.inactive"),
              value: o.users.inactive,
              href: report("inactive"),
              attention: true,
            },
            {
              label: t("analytics.volunteering.never"),
              value: o.volunteering.never,
              href: report("never_interested"),
            },
            {
              label: `${t("analytics.volunteering.showedInterest")} · ${t("analytics.inPeriod")}`,
              value: o.volunteering.showed_interest,
            },
            {
              label: `${t("analytics.volunteering.withdrew")} · ${t("analytics.inPeriod")}`,
              value: o.volunteering.withdrew,
              href: report("repeat_withdrawals"),
            },
            {
              label: t("analytics.people.archived"),
              value: o.users.archived,
              href: report("archived"),
            },
          ]}
        />
        {/* Logging in is not the same as contributing — kept apart on purpose */}
        <FigureList
          title={t("analytics.activity.title")}
          empty={t("analytics.nothingYet")}
          note={t("analytics.activity.note")}
          rows={[
            {
              label: t("analytics.activity.peopleLoggedIn"),
              value: o.activity.people_logged_in,
            },
            { label: t("analytics.activity.logins"), value: o.activity.logins },
            {
              label: t("analytics.activity.peopleContributing"),
              value: o.activity.people_contributing,
            },
            {
              label: t("analytics.activity.interests"),
              value: o.activity.interests,
            },
            { label: t("analytics.activity.shares"), value: o.activity.shares },
          ]}
        />
      </div>

      {hasTrend ? (
        <section aria-labelledby="trend-title" className="space-y-3">
          <h2 id="trend-title" className="font-sans text-xl font-semibold">
            {t("analytics.trend.title")}
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            <MonthColumns
              title={t("analytics.trend.requests")}
              points={months.map((m) => ({
                label: m.label,
                value: m.requests,
              }))}
            />
            <MonthColumns
              title={t("analytics.trend.interests")}
              points={months.map((m) => ({
                label: m.label,
                value: m.interests,
              }))}
            />
            <MonthColumns
              title={t("analytics.trend.completed")}
              points={months.map((m) => ({
                label: m.label,
                value: m.completed,
              }))}
            />
          </div>
          <details className="rounded-xl border bg-card">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium">
              {t("analytics.showTable")}
            </summary>
            <div className="overflow-x-auto border-t p-4">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b">
                    <th scope="col" className="py-2 pr-4">
                      {t("analytics.trend.month")}
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right">
                      {t("analytics.trend.requests")}
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right">
                      {t("analytics.trend.interests")}
                    </th>
                    <th scope="col" className="py-2 text-right">
                      {t("analytics.trend.completed")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => (
                    <tr key={m.month} className="border-b last:border-0">
                      <th scope="row" className="py-2 pr-4 font-medium">
                        {m.label} {m.month.slice(0, 4)}
                      </th>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {m.requests}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {m.interests}
                      </td>
                      <td className="py-2 text-right tabular-nums">
                        {m.completed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      ) : null}

      {o.by_category.length ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section
            aria-labelledby="cat-title"
            className="space-y-3 rounded-xl border bg-card p-4"
          >
            <h2 id="cat-title" className="font-sans text-xl font-semibold">
              {t("analytics.byKind")}
            </h2>
            <BarList
              items={o.by_category.map((c) => ({
                key: c.id,
                label: L(c),
                value: c.requests,
                secondary: c.completed,
              }))}
              valueLabel={t("analytics.requestsWord")}
              secondaryLabel={t("analytics.completedWord")}
              empty={t("analytics.noData")}
            />
          </section>
          <section
            aria-labelledby="dist-title"
            className="space-y-3 rounded-xl border bg-card p-4"
          >
            <h2 id="dist-title" className="font-sans text-xl font-semibold">
              {t("analytics.byDistrict")}
            </h2>
            <BarList
              items={o.by_district.map((d) => ({
                key: d.id,
                label: L(d),
                value: d.requests,
                secondary: d.completed,
                href: `/admin/analytics?range=${range.preset}&district=${d.id}`,
              }))}
              valueLabel={t("analytics.requestsWord")}
              secondaryLabel={t("analytics.completedWord")}
              empty={t("analytics.noData")}
            />
          </section>
        </div>
      ) : null}
    </div>
  );
}
