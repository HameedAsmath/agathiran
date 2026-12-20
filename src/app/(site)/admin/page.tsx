import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  FileCheck2,
  Flag,
  HandHeart,
  PartyPopper,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { NotificationCheck } from "@/components/pwa/notification-check";
import { ApproveButton } from "@/components/admin/user-actions";
import { AlertsList, type AlertItem } from "@/components/admin/alerts-list";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("overviewTitle"), robots: { index: false } };
}

type Todo = { key: string; count: number; href: string; icon: LucideIcon; urgent?: boolean };

/** Admin overview: only what needs action, plus a few key numbers. Everything else lives in Analytics. */
export default async function AdminOverview() {
  const user = await requireStaff("/admin");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const canUsers = can(user, "users.view");

  const [statsRes, pendingRes, alertsRes, overviewRes, flagsRes] = await Promise.all([
    canUsers ? supabase.rpc("admin_user_stats") : Promise.resolve({ data: null }),
    canUsers ? supabase.rpc("search_users", { p_statuses: ["pending"], p_sort: "created_asc", p_limit: 5 }) : Promise.resolve({ data: null }),
    can(user, "alerts.view")
      ? supabase.from("admin_alerts").select("id, kind, severity, title, body, request_id, user_id, created_at").is("resolved_at", null).order("created_at", { ascending: false }).limit(20)
      : Promise.resolve({ data: [] as never[] }),
    can(user, "analytics.view") ? supabase.rpc("analytics_overview", { p_from: undefined }) : Promise.resolve({ data: null }),
    can(user, "flags.view")
      ? supabase.from("suspicious_user_flags").select("id", { count: "exact", head: true }).in("status", ["open", "under_review"])
      : Promise.resolve({ count: 0 }),
  ]);

  const s = statsRes.data?.[0];
  const pending = pendingRes.data ?? [];
  const rank = { urgent: 0, warning: 1, info: 2 } as const;
  const alerts: AlertItem[] = (alertsRes.data ?? [])
    // Pending approvals already appear in "Needs your action" (with names and Approve buttons).
    .filter((a) => a.kind !== "pending_approvals")
    .sort((a, b) => rank[a.severity] - rank[b.severity])
    .map((a) => ({ id: a.id, kind: a.kind, severity: a.severity, title: a.title, body: a.body, requestId: a.request_id, userId: a.user_id }));
  const o = overviewRes.data as {
    requests?: Record<string, number>;
    users?: Record<string, number>;
    activity?: Record<string, number>;
  } | null;
  const w = o?.requests;

  // Only things someone needs to act on, and only when there is something.
  const todos: Todo[] = [
    { key: "approvals", count: Number(s?.pending ?? 0), href: "/admin/users?status=pending", icon: UserPlus },
    ...(can(user, "documents.verify") ? [{ key: "documents", count: Number(s?.documents_pending ?? 0), href: "/admin/verification", icon: FileCheck2 }] : []),
    { key: "urgent", count: Number(w?.urgent ?? 0), href: "/admin/analytics", icon: AlertTriangle, urgent: true },
    { key: "needVolunteers", count: Number(w?.unfilled ?? 0) + Number(w?.partial ?? 0), href: "/admin/analytics", icon: Users },
    { key: "offers", count: Number(w?.pending_interests ?? 0), href: "/admin/requests?tab=published", icon: HandHeart },
    { key: "completion", count: Number(w?.awaiting ?? 0), href: "/admin/requests?tab=awaiting_completion", icon: ClipboardCheck },
    { key: "flags", count: Number(flagsRes.count ?? 0), href: "/admin/flags", icon: Flag },
  ].filter((x) => x.count > 0);
  const allCaughtUp = todos.length === 0 && alerts.length === 0;

  const glance = [
    ...(o?.users ? [{ key: "activeVolunteers", value: Number(o.users.active ?? 0) + Number(o.users.new ?? 0), href: "/admin/engagement?segment=active" }] : []),
    ...(w ? [{ key: "upcoming", value: Number(w.upcoming ?? 0), href: "/admin/requests?tab=published" }] : []),
    ...(s ? [{ key: "joined", value: Number(s.recently_joined ?? 0), href: "/admin/users?sort=created_desc" }] : []),
    ...(o?.activity ? [{ key: "helped", value: Number(o.activity.assignments_completed ?? 0), href: "/admin/analytics" }] : []),
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">{t("overviewTitle")}</h1>
        <p className="mt-1 text-muted-foreground">{t("overviewLead", { name: user.fullName.split(" ")[0] })}</p>
      </div>

      <NotificationCheck userId={user.id} />

      {/* 1. Needs your action */}
      <section aria-labelledby="todo-title" className="space-y-3">
        <h2 id="todo-title" className="font-sans text-xl font-semibold">
          {t("todoTitle")}
        </h2>
        {allCaughtUp ? (
          <p className="flex items-center gap-3 rounded-xl border bg-card p-4 text-lg">
            <PartyPopper className="size-6 shrink-0 text-accent" aria-hidden="true" /> {t("allCaughtUp")}
          </p>
        ) : (
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {todos.map((x) => (
              <li key={x.key}>
                <Link href={x.href} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-secondary/60">
                  <span
                    className={`flex size-10 shrink-0 items-center justify-center rounded-full ${x.urgent ? "bg-destructive/10 text-destructive" : "bg-accent-soft text-accent-foreground dark:text-accent"}`}
                    aria-hidden="true"
                  >
                    <x.icon className="size-5" />
                  </span>
                  <span className="flex-1 font-medium">{t(`todo.${x.key}`, { count: x.count })}</span>
                  <ArrowRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. System alerts — only when there are some */}
      {alerts.length ? (
        <section aria-labelledby="alerts-title" className="space-y-3">
          <h2 id="alerts-title" className="font-sans text-xl font-semibold">
            {t("alertsTitle")}
          </h2>
          <AlertsList alerts={alerts} />
        </section>
      ) : null}

      {/* 3. New volunteers to approve — only when someone is waiting */}
      {pending.length ? (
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
        </section>
      ) : null}

      {/* 4. At a glance — four numbers; the rest is in Analytics */}
      {glance.length ? (
        <section aria-labelledby="glance-title" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="glance-title" className="font-sans text-xl font-semibold">
              {t("glanceTitle")}
            </h2>
            {can(user, "analytics.view") ? (
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin/analytics">
                  {t("seeAnalytics")} <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
          </div>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {glance.map((g) => (
              <li key={g.key}>
                <Link href={g.href} className="flex h-full flex-col gap-1 rounded-xl border bg-card p-4 hover:shadow-md">
                  <span className="text-3xl font-bold tabular-nums">{g.value}</span>
                  <span className="text-sm font-medium text-muted-foreground">{t(`glance.${g.key}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!can(user, "analytics.view") && !canUsers ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <CalendarClock className="size-5" aria-hidden="true" /> {t("overviewLimited")}
        </p>
      ) : null}
    </div>
  );
}
