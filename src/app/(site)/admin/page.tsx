import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Clock, FileCheck2, Users, UserCheck, UserCog, Archive, Ban, Sparkles } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { ApproveButton } from "@/components/admin/user-actions";
import { AlertsList, type AlertItem } from "@/components/admin/alerts-list";
import { StatGrid } from "@/components/admin/analytics";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("overviewTitle"), robots: { index: false } };
}

export default async function AdminOverview() {
  const user = await requireStaff("/admin");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const canUsers = can(user, "users.view");

  const [statsRes, pendingRes] = canUsers
    ? await Promise.all([
        supabase.rpc("admin_user_stats"),
        supabase.rpc("search_users", { p_statuses: ["pending"], p_sort: "created_asc", p_limit: 6 }),
      ])
    : [null, null];
  const s = statsRes?.data?.[0];
  const { data: alertRows } = can(user, "alerts.view")
    ? await supabase.from("admin_alerts").select("id, kind, severity, title, body, request_id, user_id, created_at").is("resolved_at", null).order("created_at", { ascending: false }).limit(30)
    : { data: [] };
  const rank = { urgent: 0, warning: 1, info: 2 } as const;
  const alerts: AlertItem[] = (alertRows ?? [])
    .sort((a, b) => rank[a.severity] - rank[b.severity])
    .map((a) => ({ id: a.id, kind: a.kind, severity: a.severity, title: a.title, body: a.body, requestId: a.request_id, userId: a.user_id }));
  const pending = pendingRes?.data ?? [];
  // Workload for coordinators (scoped to the districts they may see).
  const { data: overview } = can(user, "analytics.view") ? await supabase.rpc("analytics_overview", { p_from: undefined }) : { data: null };
  const w = (overview as { requests?: Record<string, number> } | null)?.requests;

  const cards = s
    ? [
        { label: t("stats.total"), value: s.total, icon: Users, href: "/admin/users" },
        { label: t("stats.pending"), value: s.pending, icon: Clock, href: "/admin/users?status=pending", highlight: s.pending > 0 },
        { label: t("stats.active"), value: s.active, icon: UserCheck, href: "/admin/users?status=active" },
        { label: t("stats.volunteers"), value: s.volunteers, icon: Users, href: "/admin/users?role=volunteer" },
        { label: t("stats.staff"), value: s.staff, icon: UserCog, href: "/admin/users?staff=1" },
        { label: t("stats.recent"), value: s.recently_joined, icon: Sparkles, href: "/admin/users?sort=created_desc" },
        { label: t("stats.disabled"), value: s.disabled, icon: Ban, href: "/admin/users?status=disabled" },
        { label: t("stats.archived"), value: s.archived, icon: Archive, href: "/admin/users?status=archived" },
        ...(can(user, "documents.verify")
          ? [{ label: t("stats.documents"), value: s.documents_pending, icon: FileCheck2, href: "/admin/verification", highlight: s.documents_pending > 0 }]
          : []),
      ]
    : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">{t("overviewTitle")}</h1>
        <p className="mt-1 text-muted-foreground">{t("overviewLead", { name: user.fullName.split(" ")[0] })}</p>
      </div>

      {can(user, "alerts.view") ? (
        <section aria-labelledby="alerts-title" className="space-y-3">
          <h2 id="alerts-title" className="font-sans text-xl font-semibold">
            {t("alertsTitle")}
          </h2>
          <AlertsList alerts={alerts} />
        </section>
      ) : null}

      {w ? (
        <section aria-labelledby="work-title" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="work-title" className="font-sans text-xl font-semibold">
              {t("workTitle")}
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/analytics">
                {t("seeAnalytics")} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <StatGrid
            stats={[
              { label: t("work.upcoming"), value: w.upcoming, href: "/admin/requests?tab=published" },
              { label: t("work.new"), value: w.new_7d, href: "/admin/requests?tab=published" },
              { label: t("work.needVolunteers"), value: (w.unfilled ?? 0) + (w.partial ?? 0), href: "/admin/analytics", tone: "attention" },
              { label: t("work.pendingInterests"), value: w.pending_interests, href: "/admin/requests?tab=published", tone: "attention" },
              { label: t("work.urgent"), value: w.urgent, href: "/admin/analytics", tone: "attention" },
              { label: t("work.awaiting"), value: w.awaiting, href: "/admin/requests?tab=awaiting_completion", tone: "attention" },
            ]}
          />
        </section>
      ) : null}

      {cards.length ? (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {cards.map((c) => (
            <li key={c.label}>
              <Link
                href={c.href}
                className={`flex h-full flex-col gap-2 rounded-xl border p-4 transition-shadow hover:shadow-md ${c.highlight ? "border-accent bg-accent-soft" : "bg-card"}`}
              >
                <c.icon className="size-5 text-primary" aria-hidden="true" />
                <span className="text-3xl font-bold">{Number(c.value)}</span>
                <span className="text-sm font-medium text-muted-foreground">{c.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {canUsers ? (
        <section aria-labelledby="pending-title" className="rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="pending-title" className="font-sans text-xl font-semibold">
              {t("pendingTitle")}
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/users?status=pending">
                {t("viewAll")} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          {pending.length === 0 ? (
            <p className="mt-3 text-muted-foreground">{t("pendingEmpty")}</p>
          ) : (
            <ul className="mt-3 divide-y">
              {pending.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Link href={`/admin/users/${p.id}`} className="min-w-0 flex-1">
                    <span className="block truncate font-semibold underline-offset-4 hover:underline">{p.full_name || p.email}</span>
                    <span className="block text-sm text-muted-foreground">
                      {[p.area, p.district_en].filter(Boolean).join(", ") || p.email}
                      {p.onboarding_done ? "" : ` · ${t("profileIncomplete")}`}
                    </span>
                  </Link>
                  {can(user, "users.approve") ? <ApproveButton userId={p.id} name={p.full_name || p.email} /> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
