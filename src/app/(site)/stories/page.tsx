import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BackButton } from "@/components/layout/back-button";
import { FeedbackCard } from "@/components/feedback/feedback-card";
import { Pager } from "@/components/feedback/pager";
import { getFeedback, pageNumber } from "@/lib/data/feedback";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";

const PAGE = 9;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("landing.storiesTitle"), description: t("feedback.publicLead") };
}

/** All visible feedback, a page at a time. Open to everyone, no login needed. */
export default async function StoriesPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const page = pageNumber((await searchParams).page);
  const [t, { items, total }, user] = await Promise.all([
    getTranslations(),
    getFeedback({ page, size: PAGE }),
    isSupabaseConfigured() ? getCurrentUser() : null,
  ]);
  // A page that no longer exists (entries were removed): go back to the first one.
  if (page > 1 && items.length === 0) redirect("/stories");

  return (
    <div className="container-page space-y-8 py-8 sm:py-12">
      <BackButton fallback="/" className="-mb-4" />
      <div>
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("landing.storiesTitle")}</h1>
        <p className="mt-2 max-w-2xl text-lg text-muted-foreground">{t("feedback.publicLead")}</p>
      </div>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed bg-card p-8 text-center text-lg">{t("feedback.none")}</p>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((f) => (
            <li key={f.id}>
              <FeedbackCard item={f} />
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={Math.ceil(total / PAGE)} base="/stories" />
      {user ? null : (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-6">
          <p className="text-lg font-semibold">{t("landing.ctaTitle")}</p>
          <Button asChild size="lg" variant="accent">
            <Link href="/signup">
              <HeartHandshake aria-hidden="true" /> {t("landing.ctaJoin")}
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
