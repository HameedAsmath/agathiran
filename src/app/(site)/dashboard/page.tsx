import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowRight,
  Award,
  Bell,
  BellRing,
  CalendarCheck,
  ChevronRight,
  Clock,
  HeartHandshake,
  Hourglass,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { BackButton } from "@/components/layout/back-button";
import { NotificationCheck } from "@/components/pwa/notification-check";
import { Badge } from "@/components/ui/badge";
import {
  AssignmentCard,
  type Assignment,
} from "@/components/volunteer/assignment-card";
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
  request: {
    title: string;
    slug: string;
    place_name: string | null;
    city: string | null;
    what_to_bring: string | null;
    default_start_time: string | null;
    default_end_time: string | null;
  } | null;
  date: {
    on_date: string;
    start_time: string | null;
    end_time: string | null;
  } | null;
};

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const firstName = user.fullName.split(" ")[0] || user.email || "";
  const supabase = await createClient();
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });

  const active = user.status === "active";
  const [
    { data: allocs },
    { data: interests },
    { count: completed },
    { data: matches },
    { data: past },
    { data: vp },
    { count: langCount },
    { count: catCount },
    { count: unread },
    reference,
  ] = await Promise.all([
    supabase
      .from("request_allocations")
      .select(
        "id, status, is_backup, request:requests(title, slug, place_name, city, what_to_bring, default_start_time, default_end_time), date:request_dates(on_date, start_time, end_time)",
      )
      .eq("volunteer_id", user.id)
      .in("status", ["proposed", "accepted", "withdrawal_requested"])
      .overrideTypes<AllocRow[], { merge: false }>(),
    supabase
      .from("request_interests")
      .select(
        "id, status, request:requests(title, slug, first_date, last_date, status)",
      )
      .eq("volunteer_id", user.id)
      .in("status", ["interested", "not_selected"])
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("request_allocations")
      .select("id", { count: "exact", head: true })
      .eq("volunteer_id", user.id)
      .eq("status", "completed"),
    active
      ? supabase.rpc("my_matching_requests", { p_limit: 4 })
      : Promise.resolve({ data: [] as never[] }),
    supabase
      .from("request_allocations")
      .select("id, request:requests(title, slug), date:request_dates(on_date)")
      .eq("volunteer_id", user.id)
      .eq("status", "completed")
      .order("updated_at", { ascending: false })
      .limit(5),
    supabase
      .from("volunteer_profiles")
      .select(
        "phone, area, district_id, available_weekdays, available_any_day, can_help_anything, bio, emergency_contact_phone",
      )
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("volunteer_languages")
      .select("user_id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("volunteer_categories")
      .select("user_id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null),
    getReferenceData(),
  ]);

  // Profile completeness (encouragement only — nothing is required beyond onboarding).
  const checks = [
    Boolean(vp?.phone),
    Boolean(vp?.area && vp?.district_id),
    Boolean(vp?.available_any_day || (vp?.available_weekdays ?? []).length),
    Boolean(vp?.can_help_anything || (catCount ?? 0) > 0),
    (langCount ?? 0) > 0,
  ];
  // (Emergency contact and bio were dropped from onboarding, so they no longer count.)
  const completeness = vp
    ? Math.round((checks.filter(Boolean).length / checks.length) * 100)
    : 0;
  const catName = new Map(
    reference.categories.map((c) => [c.id, label(c, locale)]),
  );
  const distName = new Map(
    reference.districts.map((d) => [d.id, label(d, locale)]),
  );

  // When nothing matches the volunteer, show the soonest open requests instead of an empty box.
  const { data: openNow } =
    active && (matches ?? []).length === 0
      ? await supabase
          .from("requests")
          .select(
            "id, slug, title, urgency, category_id, city, district_id, first_date, volunteers_needed",
          )
          .eq("status", "published")
          .is("deleted_at", null)
          .gte("last_date", today)
          .order("first_date", { ascending: true })
          .limit(3)
      : { data: [] };
  const waitingCount = (interests ?? []).filter(
    (i) => i.status === "interested",
  ).length;

  const upcoming = (allocs ?? [])
    .filter((a) => a.date && a.request && a.date.on_date >= today)
    .sort(
      (a, b) =>
        (a.status === "proposed" ? -1 : 0) -
          (b.status === "proposed" ? -1 : 0) ||
        a.date!.on_date.localeCompare(b.date!.on_date),
    );

  const contacts = await Promise.all(
    upcoming.map((a) =>
      a.status === "accepted"
        ? supabase.rpc("my_assignment_contact", { p_allocation: a.id })
        : Promise.resolve({ data: null }),
    ),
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
      timeLabel: start
        ? `${formatTime(start, locale)}${end ? ` – ${formatTime(end, locale)}` : ""}`
        : null,
      place:
        [a.request!.place_name, a.request!.city].filter(Boolean).join(", ") ||
        null,
      bring: a.request!.what_to_bring,
      contact: c ? { name: c.contact_name, phone: c.contact_phone } : null,
    };
  });

  const tiles: TileData[] = (matches ?? []).length
    ? (matches ?? []).map((m) => ({
        id: m.id,
        slug: m.slug,
        title: m.title,
        urgent: m.urgency === "urgent",
        kind: catName.get(m.category_id) ?? "",
        place: m.city || distName.get(m.district_id ?? 0) || null,
        date: m.first_date
          ? formatDateRange(m.first_date, m.first_date, locale)
          : null,
        tags: [
          m.match_place ? t("dashboard.matchPlace") : "",
          m.match_skill ? t("dashboard.matchSkill") : "",
        ].filter(Boolean),
        spots: t("dashboard.openSpots", { count: m.open_spots }),
      }))
    : (openNow ?? []).map((m) => ({
        id: m.id,
        slug: m.slug,
        title: m.title,
        urgent: m.urgency === "urgent",
        kind: catName.get(m.category_id) ?? "",
        place: m.city || distName.get(m.district_id ?? 0) || null,
        date: m.first_date
          ? formatDateRange(m.first_date, m.first_date, locale)
          : null,
        tags: [],
        spots: t("dashboard.openSpots", { count: m.volunteers_needed }),
      }));

  const stats = [
    { icon: Award, value: completed ?? 0, label: t("dashboard.stat.helped") },
    {
      icon: CalendarCheck,
      value: assignments.length,
      label: t("dashboard.stat.upcoming"),
    },
    {
      icon: Hourglass,
      value: waitingCount,
      label: t("dashboard.stat.waiting"),
    },
  ];
  const links = [
    {
      href: "/notifications",
      icon: Bell,
      label: t("dashboard.link.notifications"),
      badge: unread ?? 0,
    },
    {
      href: "/messages",
      icon: MessageSquare,
      label: t("dashboard.link.messages"),
      badge: 0,
    },
    {
      href: "/settings",
      icon: BellRing,
      label: t("dashboard.link.phone"),
      badge: 0,
    },
    {
      href: "/profile",
      icon: UserRound,
      label: t("dashboard.link.profile"),
      badge: 0,
    },
  ];

  return (
    <div className="container-page max-w-6xl space-y-6 py-8 sm:py-10">
      <BackButton fallback={user.isStaff ? "/admin" : "/"} />
      <NotificationCheck userId={user.id} />
      {/* Welcome */}
      <section className="relative overflow-hidden rounded-3xl border bg-card p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-primary/[0.07]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-24 size-48 rounded-full bg-accent/[0.06]"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">
              {t("nav.dashboard")}
            </p>
            <h1 className="text-3xl font-semibold sm:text-4xl">
              {t("dashboard.welcome", { name: firstName })}
            </h1>
            <div className="flex flex-wrap gap-2">
              {user.status === "active" ? (
                <Badge>
                  <ShieldCheck aria-hidden="true" />{" "}
                  {t("dashboard.statusActive")}
                </Badge>
              ) : (
                <Badge variant="accent">
                  <Clock aria-hidden="true" /> {t("dashboard.pendingBadge")}
                </Badge>
              )}
            </div>
            <p className="max-w-xl text-muted-foreground">
              {t(active ? "dashboard.heroLead" : "dashboard.pendingBody")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="lg">
              <Link href="/opportunities">
                <Search aria-hidden="true" /> {t("assignments.findMore")}
              </Link>
            </Button>
            {user.isStaff ? (
              <Button asChild size="lg" variant="outline">
                <Link href="/admin">
                  <LayoutDashboard aria-hidden="true" />{" "}
                  {t("dashboard.adminLink")}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {/* At a glance */}
      <ul
        className="grid grid-cols-3 gap-2 sm:gap-3"
        aria-label={t("dashboard.atAGlance")}
      >
        {stats.map((s) => (
          <li
            key={s.label}
            className="flex flex-col items-start gap-2 rounded-2xl border bg-card p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:size-11">
              <s.icon className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-bold leading-none">
                {s.value}
              </span>
              <span className="mt-1 block text-xs leading-tight text-muted-foreground sm:text-sm">
                {s.label}
              </span>
            </span>
          </li>
        ))}
      </ul>

      {!user.onboardingDone ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-accent/50 bg-accent-soft p-5">
          <h2 className="flex items-center gap-2 font-sans text-xl font-semibold">
            <HeartHandshake
              className="size-6 text-primary"
              aria-hidden="true"
            />{" "}
            {t("dashboard.completeProfile")}
          </h2>
          <Button asChild>
            <Link href="/onboarding">{t("common.continue")}</Link>
          </Button>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        {/* Main column */}
        <div className="space-y-8">
          <section aria-labelledby="assign-title" className="space-y-3">
            <h2
              id="assign-title"
              className="flex items-center gap-2 font-sans text-2xl font-semibold"
            >
              <CalendarCheck
                className="size-6 text-primary"
                aria-hidden="true"
              />{" "}
              {t("assignments.title")}
            </h2>
            {assignments.length === 0 ? (
              <EmptyState icon={CalendarCheck} text={t("assignments.empty")} />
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
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2
                  id="match-title"
                  className="flex items-center gap-2 font-sans text-2xl font-semibold"
                >
                  <Sparkles
                    className="size-6 text-primary"
                    aria-hidden="true"
                  />{" "}
                  {(matches ?? []).length
                    ? t("dashboard.forYouTitle")
                    : t("dashboard.openNowTitle")}
                </h2>
                <Link
                  href="/opportunities"
                  className="inline-flex min-h-10 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                >
                  {t("dashboard.seeAll")}{" "}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
              {(matches ?? []).length === 0 ? (
                <p className="text-muted-foreground">
                  {t(
                    tiles.length
                      ? "dashboard.forYouFallback"
                      : "dashboard.forYouEmpty",
                  )}
                </p>
              ) : null}
              {tiles.length === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  text={t("dashboard.noOpenRequests")}
                />
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {tiles.map((m) => (
                    <li key={m.id}>
                      <RequestTile m={m} urgentLabel={t("dashboard.urgent")} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          {(interests ?? []).length ? (
            <section aria-labelledby="interest-title" className="space-y-3">
              <h2
                id="interest-title"
                className="flex items-center gap-2 font-sans text-2xl font-semibold"
              >
                <Hourglass className="size-6 text-primary" aria-hidden="true" />{" "}
                {t("assignments.interestsTitle")}
              </h2>
              <ul className="divide-y rounded-2xl border bg-card">
                {(interests ?? []).map((i) =>
                  i.request ? (
                    <li
                      key={i.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-4"
                    >
                      <span className="min-w-0">
                        <Link
                          href={`/opportunities/${i.request.slug}`}
                          className="font-semibold underline-offset-4 hover:underline"
                        >
                          {i.request.title}
                        </Link>
                        <span className="block text-sm text-muted-foreground">
                          {formatDateRange(
                            i.request.first_date,
                            i.request.last_date,
                            locale,
                          )}
                        </span>
                      </span>
                      <Badge
                        variant={
                          i.status === "not_selected" ? "outline" : "accent"
                        }
                      >
                        {i.status === "not_selected"
                          ? t("assignments.notSelectedKind")
                          : t("assignments.waiting")}
                      </Badge>
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          ) : null}
        </div>

        {/* Side column */}
        <aside className="space-y-6">
          <nav
            aria-label={t("dashboard.shortcuts")}
            className="rounded-2xl border bg-card p-2"
          >
            <ul>
              {links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium hover:bg-secondary"
                  >
                    <l.icon
                      className="size-5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">{l.label}</span>
                    {l.badge ? (
                      <span className="rounded-full bg-accent px-2 text-xs font-bold leading-5 text-accent-foreground">
                        {l.badge}
                        <span className="sr-only">
                          {" "}
                          {t("dashboard.unread")}
                        </span>
                      </span>
                    ) : null}
                    <ChevronRight
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {user.onboardingDone && vp && completeness < 100 ? (
            <section
              aria-labelledby="complete-title"
              className="space-y-3 rounded-2xl border bg-card p-5"
            >
              <h2
                id="complete-title"
                className="font-sans text-lg font-semibold"
              >
                {t("dashboard.completenessTitle", { percent: completeness })}
              </h2>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completeness}
                aria-labelledby="complete-title"
                className="h-2.5 overflow-hidden rounded-full bg-secondary"
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${completeness}%` }}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                {t("dashboard.completenessHint")}
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href="/profile">{t("dashboard.completeNow")}</Link>
              </Button>
            </section>
          ) : null}

          {(past ?? []).length ? (
            <section
              aria-labelledby="past-title"
              className="space-y-3 rounded-2xl border bg-card p-5"
            >
              <h2
                id="past-title"
                className="flex items-center gap-2 font-sans text-lg font-semibold"
              >
                <Award className="size-5 text-primary" aria-hidden="true" />{" "}
                {t("dashboard.pastTitle")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("dashboard.pastThanks", { count: completed ?? 0 })}
              </p>
              <ul className="space-y-2 text-sm">
                {(past ?? []).map((p) =>
                  p.request ? (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-baseline justify-between gap-x-2"
                    >
                      <span className="font-medium">{p.request.title}</span>
                      {p.date ? (
                        <span className="text-muted-foreground">
                          {formatDateRange(
                            p.date.on_date,
                            p.date.on_date,
                            locale,
                          )}
                        </span>
                      ) : null}
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

type TileData = {
  id: string;
  slug: string;
  title: string;
  urgent: boolean;
  kind: string;
  place: string | null;
  date: string | null;
  tags: string[];
  spots: string;
};

/** A request card in "Requests for you" / "Open requests right now". */
function RequestTile({ m, urgentLabel }: { m: TileData; urgentLabel: string }) {
  return (
    <Link
      href={`/opportunities/${m.slug}`}
      className={`flex h-full flex-col gap-2 rounded-2xl border p-4 transition-shadow hover:shadow-md ${m.urgent ? "border-accent bg-accent-soft" : "bg-card"}`}
    >
      <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span className="font-medium text-primary">{m.kind}</span>
        {m.urgent ? <Badge variant="accent">{urgentLabel}</Badge> : null}
      </span>
      <span className="font-semibold leading-snug">{m.title}</span>
      <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        {m.place ? (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-4" aria-hidden="true" /> {m.place}
          </span>
        ) : null}
        {m.date ? <span>{m.date}</span> : null}
        <span>{m.spots}</span>
      </span>
      {m.tags.length ? (
        <span className="flex flex-wrap gap-1.5">
          {m.tags.map((tag) => (
            <Badge key={tag} variant="outline">
              {tag}
            </Badge>
          ))}
        </span>
      ) : null}
    </Link>
  );
}

/** Friendly empty state with an icon. */
function EmptyState({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-dashed p-5 text-muted-foreground">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p>{text}</p>
    </div>
  );
}
