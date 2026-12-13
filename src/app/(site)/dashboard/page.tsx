import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Award, Bell, BellRing, Clock, HeartHandshake, MapPin, MessageSquare, Search, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AssignmentCard, type Assignment } from "@/components/volunteer/assignment-card";
import { formatDateRange, formatTime } from "@/lib/format";
import { getReferenceData, label } from "@/lib/data/reference";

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

  const active = user.status === "active";
  const [{ data: allocs }, { data: interests }, { count: completed }, { data: matches }, { data: past }, { data: vp }, { count: langCount }, { count: catCount }, { count: unread }, reference] = await Promise.all([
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
    active ? supabase.rpc("my_matching_requests", { p_limit: 4 }) : Promise.resolve({ data: [] as never[] }),
    supabase
      .from("request_allocations")
      .select("id, request:requests(title, slug), date:request_dates(on_date)")
      .eq("volunteer_id", user.id)
      .eq("status", "completed")
      .order("updated_at", { ascending: false })
      .limit(5),
    supabase.from("volunteer_profiles").select("phone, area, district_id, available_weekdays, available_any_day, can_help_anything, bio, emergency_contact_phone").eq("user_id", user.id).maybeSingle(),
    supabase.from("volunteer_languages").select("user_id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("volunteer_categories").select("user_id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
    getReferenceData(),
  ]);

  // Profile completeness (encouragement only — nothing is required beyond onboarding).
  const checks = [
    Boolean(vp?.phone),
    Boolean(vp?.area && vp?.district_id),
    Boolean(vp?.available_any_day || (vp?.available_weekdays ?? []).length),
    Boolean(vp?.can_help_anything || (catCount ?? 0) > 0),
    (langCount ?? 0) > 0,
    Boolean(vp?.emergency_contact_phone),
    Boolean(vp?.bio),
  ];
  const completeness = vp ? Math.round((checks.filter(Boolean).length / checks.length) * 100) : 0;
  const catName = new Map(reference.categories.map((c) => [c.id, label(c, locale)]));
  const distName = new Map(reference.districts.map((d) => [d.id, label(d, locale)]));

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

      {/* Shortcuts */}
      <nav aria-label={t("dashboard.shortcuts")}>
        <ul className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-4">
          {[
            { href: "/notifications", icon: Bell, label: t("dashboard.link.notifications"), badge: unread ?? 0 },
            { href: "/messages", icon: MessageSquare, label: t("dashboard.link.messages"), badge: 0 },
            { href: "/settings", icon: BellRing, label: t("dashboard.link.phone"), badge: 0 },
            { href: "/profile", icon: UserRound, label: t("dashboard.link.profile"), badge: 0 },
          ].map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex min-h-14 items-center gap-2 rounded-xl border bg-card px-3 py-2 font-medium hover:bg-secondary">
                <l.icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0 flex-1 leading-tight [overflow-wrap:anywhere]">{l.label}</span>
                {l.badge ? (
                  <span className="rounded-full bg-accent px-2 text-xs font-bold leading-5 text-accent-foreground">
                    {l.badge}
                    <span className="sr-only"> {t("dashboard.unread")}</span>
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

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

      {active ? (
        <section aria-labelledby="match-title" className="space-y-3">
          <h2 id="match-title" className="flex items-center gap-2 font-sans text-2xl font-semibold">
            <Sparkles className="size-6 text-primary" aria-hidden="true" /> {t("dashboard.forYouTitle")}
          </h2>
          {(matches ?? []).length === 0 ? (
            <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">{t("dashboard.forYouEmpty")}</p>
          ) : (
            <ul className="space-y-3">
              {(matches ?? []).map((m) => (
                <li key={m.id}>
                  <Link href={`/opportunities/${m.slug}`} className={`block rounded-xl border p-4 hover:shadow-md ${m.urgency === "urgent" ? "border-accent bg-accent-soft" : "bg-card"}`}>
                    <span className="block font-semibold">{m.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      <span>{catName.get(m.category_id)}</span>
                      {m.district_id || m.city ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-4" aria-hidden="true" /> {m.city || distName.get(m.district_id ?? 0)}
                        </span>
                      ) : null}
                      {m.first_date ? <span>{formatDateRange(m.first_date, m.first_date, locale)}</span> : null}
                    </span>
                    <span className="mt-2 flex flex-wrap gap-2 text-xs font-medium">
                      {m.urgency === "urgent" ? <Badge variant="accent">{t("dashboard.urgent")}</Badge> : null}
                      {m.match_place ? <Badge variant="outline">{t("dashboard.matchPlace")}</Badge> : null}
                      {m.match_skill ? <Badge variant="outline">{t("dashboard.matchSkill")}</Badge> : null}
                      <span className="text-muted-foreground">{t("dashboard.openSpots", { count: m.open_spots })}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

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

      {(past ?? []).length ? (
        <section aria-labelledby="past-title" className="space-y-3">
          <h2 id="past-title" className="flex items-center gap-2 font-sans text-2xl font-semibold">
            <Award className="size-6 text-primary" aria-hidden="true" /> {t("dashboard.pastTitle")}
          </h2>
          <p className="text-muted-foreground">{t("dashboard.pastThanks", { count: completed ?? 0 })}</p>
          <ul className="space-y-2">
            {(past ?? []).map((p) =>
              p.request ? (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border bg-card p-3">
                  <span className="font-medium">{p.request.title}</span>
                  {p.date ? <span className="text-sm text-muted-foreground">{formatDateRange(p.date.on_date, p.date.on_date, locale)}</span> : null}
                </li>
              ) : null,
            )}
          </ul>
        </section>
      ) : null}

      {user.onboardingDone && vp && completeness < 100 ? (
        <section aria-labelledby="complete-title" className="space-y-3 rounded-2xl border bg-card p-5">
          <h2 id="complete-title" className="font-sans text-xl font-semibold">
            {t("dashboard.completenessTitle", { percent: completeness })}
          </h2>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completeness}
            aria-labelledby="complete-title"
            className="h-3 overflow-hidden rounded-full bg-secondary"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${completeness}%` }} />
          </div>
          <p className="text-muted-foreground">{t("dashboard.completenessHint")}</p>
          <Button asChild variant="outline">
            <Link href="/profile">{t("dashboard.completeNow")}</Link>
          </Button>
        </section>
      ) : null}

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
