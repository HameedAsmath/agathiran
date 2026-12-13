import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarDays, MapPin } from "lucide-react";
import { getUpcomingRequests } from "@/lib/data/public";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/brand/category-icon";
import { formatDateRange } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("opportunities");
  return { title: t("title") };
}

/** Public listing of published requests (real data via RLS). Filters arrive in Phase 3. */
export default async function OpportunitiesPage() {
  const t = await getTranslations();
  const locale = await getLocale();
  const requests = await getUpcomingRequests(50);

  return (
    <div className="container-page space-y-6 py-10">
      <div>
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("opportunities.title")}</h1>
        <p className="mt-2 max-w-2xl text-lg text-muted-foreground">{t("opportunities.lead")}</p>
      </div>
      {requests.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card p-8 text-center text-lg">{t("opportunities.empty")}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {requests.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap gap-2">
                <Badge>
                  <CategoryIcon categoryKey={r.categoryKey} />
                  {locale === "ta" ? r.categoryNameTa : r.categoryNameEn}
                </Badge>
                {r.urgency === "urgent" ? <Badge variant="urgent">⚠ {t("landing.urgent")}</Badge> : null}
              </div>
              <h2 className="font-sans text-lg font-semibold">
                <Link href={`/opportunities/${r.slug}`} className="underline-offset-4 hover:underline">
                  {r.title}
                </Link>
              </h2>
              <p className="flex items-center gap-2 text-muted-foreground">
                <CalendarDays className="size-4" aria-hidden="true" />
                {formatDateRange(r.firstDate, r.lastDate, locale)}
              </p>
              {r.city || r.placeName ? (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="size-4" aria-hidden="true" />
                  {[r.placeName, r.city].filter(Boolean).join(", ")}
                </p>
              ) : null}
              <p className="mt-auto font-semibold text-primary">
                {t("landing.volunteersNeeded", { count: r.volunteersNeeded })}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
