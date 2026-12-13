import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Award, Clock, HeartHandshake, Search, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AssignmentCard, type Assignment } from "@/components/volunteer/assignment-card";
import { formatDateRange, formatTime } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("dashboard") };
}

type AllocRow = {
  id: string;
  status: Assignment["status"];
  is_backup: boolean;
  request: { title: string; slug: string; place_name: string | null; city: string | null; what_to_bring: string | null; default_start_time: string | null; default_end_time: string | null } | null;
  date: { on_date: string; start_time: string | null; end_time: string | null } | null;
};

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const firstName = user.fullName.split(" ")[0] || user.email || "";
  const supabase = await createClient();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  const [{ data: allocs }, { data: interests }, { count: completed }] = await Promise.all([
    supabase
      .from("request_allocations")
      .select("id, status, is_backup, request:requests(title, slug, place_name, city, what_to_bring, default_start_time, default_end_time), date:request_dates(on_date, start_time, end_time)")
      .eq("volunteer_id", user.id)
      .in("status", ["proposed", "accepted", "withdrawal_requested"])
      .overrideTypes<AllocRow[], { merge: false }>(),
    supabase
      .from("request_interests")
      .select("id, status, request:requests(title, slug, first_date, last_date, status)")
      .eq("volunteer_id", user.id)
      .in("status", ["interested", "not_selected"])
      .order("created_at", { ascending: false })
      .limit(10),
    supabase.from("request_allocations").select("id", { count: "exact", head: true }).eq("volunteer_id", user.id).eq("status", "completed"),
  ]);

  const upcoming = (allocs ?? [])
    .filter((a) => a.date && a.request && a.date.on_date >= today)
    .sort((a, b) => (a.status === "proposed" ? -1 : 0) - (b.status === "proposed" ? -1 : 0) || a.date!.on_date.localeCompare(b.date!.on_date));

  const contacts = await Promise.all(
    upcoming.map((a) => (a.status === "accepted" ? supabase.rpc("my_assignment_contact", { p_allocation: a.id }) : Promise.resolve({ data: null }))),
  );

  const assignments: Assignment[] = upcoming.map((a, i) => {
    const start = a.date!.start_time ?? a.request!.default_start_time;
    const end = a.date!.end_time ?? a.request!.default_end_time;
    const c = contacts[i]?.data?.[0];
    return {
      id: a.id,
      status: a.status,
      isBackup: a.is_backup,
      title: a.request!.title,
      slug: a.request!.slug,
      dateLabel: formatDateRange(a.date!.on_date, a.date!.on_date, locale),
      timeLabel: start ? `${formatTime(start, locale)}${end ? ` – ${formatTime(end, locale)}` : ""}` : null,
      place: [a.request!.place_name, a.request!.city].filter(Boolean).join(", ") || null,
      bring: a.request!.what_to_bring,
      contact: c ? { name: c.contact_name, phone: c.contact_phone } : null,
    };
  });

  return (
    <div className="container-page max-w-3xl space-y-8 py-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("dashboard.welcome", { name: firstName })}</h1>
        <div className="flex flex-wrap gap-2">
          {user.status === "active" ? (
            <Badge>
              <ShieldCheck aria-hidden="true" /> {t("dashboard.statusActive")}
            </Badge>
          ) : (
            <Badge variant="accent">
              <Clock aria-hidden="true" /> {t("dashboard.pendingBadge")}
            </Badge>
          )}
          {completed ? (
            <Badge variant="accent">
              <Award aria-hidden="true" /> {t("assignments.helpedCount", { count: completed })}
            </Badge>
          ) : null}
        </div>
      </div>

      {user.status === "pending" ? (
        <section aria-labelledby="pending-title" className="rounded-2xl border bg-card p-6">
          <h2 id="pending-title" className="font-sans text-xl font-semibold">
            {t("dashboard.pendingTitle")}
          </h2>
          <p className="mt-2 text-muted-foreground">{t("dashboard.pendingBody")}</p>
        </section>
      ) : null}

      {!user.onboardingDone ? (
        <section className="rounded-2xl border border-accent/50 bg-accent-soft p-6">
          <h2 className="flex items-center gap-2 font-sans text-xl font-semibold">
            <HeartHandshake className="size-6 text-primary" aria-hidden="true" /> {t("dashboard.completeProfile")}
          </h2>
          <Button asChild className="mt-4">
            <Link href="/onboarding">{t("common.continue")}</Link>
          </Button>
        </section>
      ) : null}

      <section aria-labelledby="assign-title" className="space-y-3">
        <h2 id="assign-title" className="font-sans text-2xl font-semibold">
          {t("assignments.title")}
        </h2>
        {assignments.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">{t("assignments.empty")}</p>
        ) : (
          <div className="space-y-3">
            {assignments.map((a) => (
              <AssignmentCard key={a.id} a={a} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="interest-title" className="space-y-3">
        <h2 id="interest-title" className="font-sans text-2xl font-semibold">
          {t("assignments.interestsTitle")}
        </h2>
        {(interests ?? []).length === 0 ? (
          <p className="text-muted-foreground">{t("assignments.noInterests")}</p>
        ) : (
          <ul className="space-y-2">
            {(interests ?? []).map((i) =>
              i.request ? (
                <li key={i.id} className="rounded-xl border bg-card p-4">
                  <Link href={`/opportunities/${i.request.slug}`} className="font-semibold underline-offset-4 hover:underline">
                    {i.request.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">{formatDateRange(i.request.first_date, i.request.last_date, locale)}</p>
                  <p className="mt-1 text-sm">{i.status === "not_selected" ? t("assignments.notSelectedKind") : t("assignments.waiting")}</p>
                </li>
              ) : null,
            )}
          </ul>
        )}
      </section>

      <Button asChild size="lg" variant="outline">
        <Link href="/opportunities">
          <Search aria-hidden="true" /> {t("assignments.findMore")}
        </Link>
      </Button>

      {user.isStaff ? (
        <Button asChild variant="ghost">
          <Link href="/admin">
            <ShieldCheck aria-hidden="true" /> {t("nav.admin")}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
