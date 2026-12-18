import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, HandHeart, MapPin, Plus, Search } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getNewOfferCounts } from "@/lib/data/offers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/brand/category-icon";
import { RequestStatusBadge } from "@/components/requests/status-badge";
import { formatDateRange } from "@/lib/format";
import type { Database } from "@/types/database";

type Status = Database["public"]["Enums"]["request_status"];
const TABS: Array<{ key: string; statuses: Status[] }> = [
  { key: "active", statuses: ["draft", "published", "awaiting_completion"] },
  { key: "draft", statuses: ["draft"] },
  { key: "published", statuses: ["published"] },
  { key: "awaiting_completion", statuses: ["awaiting_completion"] },
  { key: "closed", statuses: ["completed", "not_completed", "cancelled"] },
  { key: "archived", statuses: ["archived"] },
];
const PAGE = 30;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.nav");
  return { title: t("requests"), robots: { index: false } };
}

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await requireStaff("/admin/requests");
  if (!can(user, "requests.view_all") && !can(user, "requests.create"))
    redirect("/admin");
  const [t, locale, sp] = await Promise.all([
    getTranslations(),
    getLocale(),
    searchParams,
  ]);
  const tab = TABS.find((x) => x.key === sp.tab) ?? TABS[0];
  const q = (sp.q ?? "").slice(0, 100).trim();
  const page = Math.max(1, Number(sp.page) || 1);

  const supabase = await createClient();
  let query = supabase
    .from("requests")
    .select(
      "id, title, status, urgency, first_date, last_date, city, place_name, volunteers_needed, assistance_categories(key, name_en, name_ta), request_dates(count)",
      { count: "exact" },
    )
    .is("deleted_at", null)
    .in("status", tab.statuses)
    .order("first_date", {
      ascending: tab.key !== "closed" && tab.key !== "archived",
      nullsFirst: false,
    })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (q)
    query = query.ilike("title", `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const [{ data: rows, count }, offers] = await Promise.all([
    query,
    getNewOfferCounts(),
  ]);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">{t("admin.nav.requests")}</h1>
          <p className="mt-1 text-muted-foreground">{t("requestAdmin.lead")}</p>
        </div>
        {can(user, "requests.create") ? (
          <Button asChild size="lg">
            <Link href="/admin/requests/new">
              <Plus aria-hidden="true" /> {t("requestAdmin.new")}
            </Link>
          </Button>
        ) : null}
      </div>

      <nav
        aria-label={t("requestAdmin.tabs")}
        className="-mx-1 overflow-x-auto"
      >
        <ul className="flex gap-1 px-1">
          {TABS.map((x) => (
            <li key={x.key}>
              <Link
                href={`/admin/requests?tab=${x.key}`}
                aria-current={x.key === tab.key ? "page" : undefined}
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 font-medium aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground hover:bg-secondary aria-[current=page]:hover:bg-primary"
              >
                {t(`requestAdmin.tab.${x.key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <form method="get" role="search" className="flex gap-2">
        <input type="hidden" name="tab" value={tab.key} />
        <label htmlFor="rq" className="sr-only">
          {t("requestAdmin.search")}
        </label>
        <Input
          id="rq"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={t("requestAdmin.search")}
        />
        <Button type="submit" variant="outline">
          <Search aria-hidden="true" />{" "}
          <span className="sr-only sm:not-sr-only">{t("admin.search")}</span>
        </Button>
      </form>

      <p role="status" className="font-medium">
        {t("requestAdmin.count", { count: count ?? 0 })}
      </p>

      {(rows ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          {t("requestAdmin.empty")}
        </p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {(rows ?? []).map((r) => (
            <li key={r.id}>
              <Link
                href={`/admin/requests/${r.id}`}
                className="flex h-full flex-col gap-2 rounded-xl border bg-card p-4 transition-shadow hover:shadow-md"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <RequestStatusBadge
                    status={r.status}
                    label={t(`requestStatus.${r.status}`)}
                  />
                  {r.assistance_categories ? (
                    <Badge variant="muted">
                      <CategoryIcon categoryKey={r.assistance_categories.key} />
                      {locale === "ta"
                        ? r.assistance_categories.name_ta
                        : r.assistance_categories.name_en}
                    </Badge>
                  ) : null}
                  {r.urgency === "urgent" ? (
                    <Badge variant="urgent">⚠ {t("landing.urgent")}</Badge>
                  ) : null}
                  {offers.get(r.id) ? (
                    <Badge variant="accent" className="ml-auto">
                      <HandHeart aria-hidden="true" />{" "}
                      {t("requestAdmin.newOffers", {
                        count: offers.get(r.id) ?? 0,
                      })}
                    </Badge>
                  ) : null}
                </div>
                <h2 className="font-sans text-lg font-semibold">{r.title}</h2>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  {r.first_date
                    ? formatDateRange(r.first_date, r.last_date, locale)
                    : t("requestAdmin.noDates")}
                  {" · "}
                  {t("requestAdmin.days", {
                    count: r.request_dates?.[0]?.count ?? 0,
                  })}
                </p>
                {r.place_name || r.city ? (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MapPin className="size-4" aria-hidden="true" />{" "}
                    {[r.place_name, r.city].filter(Boolean).join(", ")}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 ? (
        <nav
          aria-label={t("admin.pagination")}
          className="flex items-center justify-between"
        >
          {page > 1 ? (
            <Button asChild variant="outline">
              <Link
                href={`/admin/requests?tab=${tab.key}&q=${encodeURIComponent(q)}&page=${page - 1}`}
              >
                {t("admin.previous")}
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-sm">{t("admin.pageOf", { page, pages })}</span>
          {page < pages ? (
            <Button asChild variant="outline">
              <Link
                href={`/admin/requests?tab=${tab.key}&q=${encodeURIComponent(q)}&page=${page + 1}`}
              >
                {t("admin.next")}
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
