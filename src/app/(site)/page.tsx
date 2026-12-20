import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowRight,
  CalendarDays,
  HeartHandshake,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Search,
  HandHeart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationCheck } from "@/components/pwa/notification-check";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/motion/reveal";
import { HeroIllustration } from "@/components/brand/hero-illustration";
import { CategoryIcon, CATEGORY_KEYS } from "@/components/brand/category-icon";
import { getImpactStats, getUpcomingRequests } from "@/lib/data/public";
import { getFeedback } from "@/lib/data/feedback";
import { FeedbackCard } from "@/components/feedback/feedback-card";
import { getCoordinators } from "@/lib/site";
import { telLink, whatsappLink } from "@/lib/utils";
import { formatDateRange } from "@/lib/format";

export default async function LandingPage() {
  const t = await getTranslations();
  const locale = await getLocale();
  const [upcoming, stats, feedback] = await Promise.all([getUpcomingRequests(6), getImpactStats(), getFeedback({ size: 3 })]);
  const coordinators = getCoordinators();
  const user = isSupabaseConfigured() ? await getCurrentUser() : null;

  const steps = [
    { icon: UserPlus, title: t("landing.how1Title"), body: t("landing.how1Body") },
    { icon: Search, title: t("landing.how2Title"), body: t("landing.how2Body") },
    { icon: HandHeart, title: t("landing.how3Title"), body: t("landing.how3Body") },
    { icon: Sparkles, title: t("landing.how4Title"), body: t("landing.how4Body") },
  ];

  return (
    <>
      {user ? (
        <div className="container-page empty:hidden *:mt-4">
          <NotificationCheck userId={user.id} />
        </div>
      ) : null}
      {/* ---------------- Hero ---------------- */}
      <section aria-labelledby="hero-title" className="relative overflow-hidden">
        <div
          aria-hidden="true"
          data-decorative
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--color-primary-soft),transparent_60%)]"
        />
        <div className="container-page relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
          <div className="space-y-6">
            <Badge variant="accent" className="px-3 py-1">
              <HeartHandshake aria-hidden="true" /> {t("landing.heroEyebrow")}
            </Badge>
            <h1 id="hero-title" className="text-[2.1rem] font-semibold leading-tight sm:text-5xl lg:text-6xl">
              {t("landing.heroTitle")}
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground sm:text-xl">{t("landing.heroLead")}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" variant="accent">
                <Link href="/signup">
                  <HeartHandshake aria-hidden="true" />
                  {t("landing.heroCtaJoin")}
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/opportunities">
                  {t("landing.heroCtaBrowse")}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
            {stats && stats.volunteers > 0 ? (
              <dl className="flex flex-wrap gap-x-8 gap-y-3 pt-2">
                <Stat value={stats.volunteers} label={t("landing.statVolunteers")} locale={locale} />
                {stats.dutiesCompleted > 0 ? (
                  <Stat value={stats.dutiesCompleted} label={t("landing.statDuties")} locale={locale} />
                ) : null}
                {stats.districts > 0 ? (
                  <Stat value={stats.districts} label={t("landing.statDistricts")} locale={locale} />
                ) : null}
              </dl>
            ) : null}
          </div>
          <Reveal className="mx-auto w-full max-w-md lg:max-w-none">
            <HeroIllustration label={t("landing.heroImageAlt")} />
          </Reveal>
        </div>
      </section>

      {/* ---------------- About ---------------- */}
      <section id="about" aria-labelledby="about-title" className="scroll-mt-20 border-y bg-card py-16">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <h2 id="about-title" className="text-3xl font-semibold sm:text-4xl">
              {t("landing.aboutTitle")}
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">{t("landing.aboutBody")}</p>
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {[
              { icon: HeartHandshake, title: t("landing.aboutPoint1Title"), body: t("landing.aboutPoint1Body") },
              { icon: Users, title: t("landing.aboutPoint2Title"), body: t("landing.aboutPoint2Body") },
              { icon: ShieldCheck, title: t("landing.aboutPoint3Title"), body: t("landing.aboutPoint3Body") },
            ].map((p, i) => (
              <Reveal as="li" key={p.title} delay={i * 0.08} className="rounded-xl border bg-background p-5">
                <p.icon className="size-8 text-primary" aria-hidden="true" />
                <h3 className="mt-3 font-sans text-lg font-semibold">{p.title}</h3>
                <p className="mt-1 text-muted-foreground">{p.body}</p>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------------- Kinds of help ---------------- */}
      <section aria-labelledby="kinds-title" className="py-16">
        <div className="container-page">
          <h2 id="kinds-title" className="text-3xl font-semibold sm:text-4xl">
            {t("landing.kindsTitle")}
          </h2>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{t("landing.kindsLead")}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORY_KEYS.map((key, i) => (
              <Reveal as="li" key={key} delay={(i % 4) * 0.06} className="group rounded-xl border bg-card p-5 shadow-sm">
                <span className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <CategoryIcon categoryKey={key} className="size-6" />
                </span>
                <h3 className="mt-4 font-sans text-lg font-semibold">{t(`categories.${key}`)}</h3>
                <p className="mt-1 text-muted-foreground">{t(`categories.${key}_desc`)}</p>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------------- Upcoming requests ---------------- */}
      <section aria-labelledby="upcoming-title" className="bg-secondary/50 py-16">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 id="upcoming-title" className="text-3xl font-semibold sm:text-4xl">
                {t("landing.upcomingTitle")}
              </h2>
              <p className="mt-3 text-lg text-muted-foreground">{t("landing.upcomingLead")}</p>
            </div>
            <Button asChild variant="outline">
              <Link href="/opportunities">
                {t("landing.upcomingViewAll")} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>

          {upcoming.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed bg-card p-8 text-center">
              <CalendarDays className="mx-auto size-10 text-primary" aria-hidden="true" />
              <p className="mx-auto mt-3 max-w-lg text-lg">{t("landing.upcomingEmpty")}</p>
              <Button asChild className="mt-5">
                <Link href="/signup">{t("landing.heroCtaJoin")}</Link>
              </Button>
            </div>
          ) : (
            <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/opportunities/${r.slug}`}
                    className="flex h-full flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>
                        <CategoryIcon categoryKey={r.categoryKey} />
                        {locale === "ta" ? r.categoryNameTa : r.categoryNameEn}
                      </Badge>
                      {r.urgency === "urgent" ? <Badge variant="urgent">⚠ {t("landing.urgent")}</Badge> : null}
                    </div>
                    <h3 className="font-sans text-lg font-semibold leading-snug">{r.title}</h3>
                    <p className="flex items-center gap-2 text-muted-foreground">
                      <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                      {formatDateRange(r.firstDate, r.lastDate, locale)}
                    </p>
                    {r.placeName || r.city || r.districtEn ? (
                      <p className="flex items-center gap-2 text-muted-foreground">
                        <MapPin className="size-4 shrink-0" aria-hidden="true" />
                        {[r.placeName, r.city ?? (locale === "ta" ? r.districtTa : r.districtEn)].filter(Boolean).join(", ")}
                      </p>
                    ) : null}
                    <p className="mt-auto font-semibold text-primary">
                      {t("landing.volunteersNeeded", { count: r.volunteersNeeded })}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* ---------------- How it works ---------------- */}
      <section id="how" aria-labelledby="how-title" className="scroll-mt-20 py-16">
        <div className="container-page">
          <h2 id="how-title" className="text-3xl font-semibold sm:text-4xl">
            {t("landing.howTitle")}
          </h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.08} className="relative rounded-xl border bg-card p-5">
                <span
                  className="absolute -top-4 left-5 flex size-9 items-center justify-center rounded-full bg-accent text-base font-bold text-accent-foreground"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <s.icon className="mt-3 size-7 text-primary" aria-hidden="true" />
                <h3 className="mt-3 font-sans text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-muted-foreground">{s.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- Stories ---------------- */}
      {/* Real feedback posted by staff (Admin → Feedback). No entries, no section. */}
      {feedback.items.length ? (
        <section aria-labelledby="stories-title" className="border-y bg-card py-16">
          <div className="container-page">
            <h2 id="stories-title" className="text-3xl font-semibold sm:text-4xl">
              {t("landing.storiesTitle")}
            </h2>
            <ul className="mt-8 grid gap-5 md:grid-cols-3">
              {feedback.items.map((f, i) => (
                <Reveal as="li" key={f.id} delay={i * 0.08}>
                  <FeedbackCard item={f} short />
                </Reveal>
              ))}
            </ul>
            {/* Also when a long story is shortened above, so it can be read in full. */}
            {feedback.total > feedback.items.length || feedback.items.some((f) => Math.max(f.quoteEn?.length ?? 0, f.quoteTa?.length ?? 0) > 140) ? (
              <div className="mt-8 text-center">
                <Button asChild size="lg" variant="outline">
                  <Link href="/stories">
                    {t("feedback.seeMore")} <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* ---------------- CTA ---------------- */}
      <section aria-labelledby="cta-title" className="py-16">
        <div className="container-page">
          <div className="rounded-2xl bg-primary px-6 py-12 text-center text-primary-foreground sm:px-12">
            <h2 id="cta-title" className="mx-auto max-w-2xl text-3xl font-semibold sm:text-4xl">
              {t("landing.ctaTitle")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg opacity-90">{t("landing.ctaBody")}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" variant="accent">
                <Link href="/signup">{t("landing.ctaJoin")}</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-primary-foreground/60 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
              >
                <Link href="/signup?voice=1">
                  <Mic aria-hidden="true" /> {t("landing.ctaVoice")}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- Contact ---------------- */}
      <section id="contact" aria-labelledby="contact-title" className="scroll-mt-20 pb-16">
        <div className="container-page">
          <h2 id="contact-title" className="text-3xl font-semibold sm:text-4xl">
            {t("landing.contactTitle")}
          </h2>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{t("landing.contactLead")}</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {coordinators.map((c) => (
              <li key={c.phone} className="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:flex-row sm:items-center">
                <p className="flex-1 text-lg font-semibold">{c.name}</p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline">
                    <a href={telLink(c.phone)}>
                      <Phone aria-hidden="true" /> {t("landing.contactCall", { name: c.name })}
                    </a>
                  </Button>
                  <Button asChild variant="secondary">
                    <a href={whatsappLink(c.phone)} target="_blank" rel="noopener noreferrer">
                      <MessageCircle aria-hidden="true" /> WhatsApp
                    </a>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

function Stat({ value, label, locale }: { value: number; label: string; locale: string }) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd className="text-3xl font-bold text-primary">
        {new Intl.NumberFormat(locale === "ta" ? "ta-IN" : "en-IN").format(value)}
        <span className="ml-2 text-base font-medium text-muted-foreground" aria-hidden="true">
          {label}
        </span>
      </dd>
    </div>
  );
}
