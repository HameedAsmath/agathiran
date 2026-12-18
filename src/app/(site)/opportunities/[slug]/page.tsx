import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, HeartHandshake, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { getReferenceData } from "@/lib/data/reference";
import { getCoordinators } from "@/lib/site";
import { whatsappLink } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  RequestPublicView,
  PUBLIC_REQUEST_SELECT,
  type PublicRequestView,
} from "@/components/requests/request-public-view";
import { TrackedShareButtons } from "@/components/requests/tracked-share";
import {
  InterestPanel,
  type InterestState,
} from "@/components/requests/interest-panel";
import { Comments, type CommentView } from "@/components/requests/comments";
import { can } from "@/lib/auth/session";
import { formatDateRange, formatTime } from "@/lib/format";

async function load(slug: string): Promise<PublicRequestView | null> {
  if (!isSupabaseConfigured() || !/^[a-z0-9]{6,20}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("requests")
    .select(PUBLIC_REQUEST_SELECT)
    .eq("slug", slug)
    .eq("status", "published")
    .is("deleted_at", null)
    .maybeSingle()
    .overrideTypes<PublicRequestView, { merge: false }>();
  return data ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r) return {};
  const description = r.public_note ?? r.description ?? undefined;
  return {
    title: r.title,
    description,
    openGraph: { title: r.title, description, type: "article" },
  };
}

export default async function OpportunityDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) notFound();
  const [t, locale, reference, user] = await Promise.all([
    getTranslations(),
    getLocale(),
    getReferenceData(),
    isSupabaseConfigured() ? getCurrentUser() : null,
  ]);

  // Volunteer's own state + which dates are already full.
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  const upcoming = r.dates
    .filter((d) => d.status === "scheduled" && d.on_date >= today)
    .sort((a, b) => a.on_date.localeCompare(b.on_date));
  let interest: InterestState = { status: "none", dateIds: [] };
  let dateOptions: Array<{ id: string; label: string; full: boolean }> = [];
  if (user) {
    const supabase = await createClient();
    // Engagement tracking (opening a request counts as viewing, not as contributing).
    await supabase
      .from("user_activity_events")
      .insert({
        user_id: user.id,
        event_type: "request_opened",
        request_id: r.id,
      });
    const [{ data: mine }, counts] = await Promise.all([
      supabase
        .from("request_interests")
        .select("status, request_interest_dates(request_date_id)")
        .eq("request_id", r.id)
        .eq("volunteer_id", user.id)
        .maybeSingle(),
      Promise.all(
        upcoming.map((d) =>
          supabase.rpc("date_allocated_count", { p_date: d.id }),
        ),
      ),
    ]);
    if (mine)
      interest = {
        status: mine.status,
        dateIds: (mine.request_interest_dates ?? []).map(
          (x) => x.request_date_id,
        ),
      };
    dateOptions = upcoming.map((d, i) => {
      const start = d.start_time ?? r.default_start_time;
      return {
        id: d.id,
        label: [
          formatDateRange(d.on_date, d.on_date, locale),
          start ? formatTime(start, locale) : null,
          d.subject,
        ]
          .filter(Boolean)
          .join(" · "),
        full:
          Number(counts[i]?.data ?? 0) >=
          (d.volunteers_needed ?? r.volunteers_needed),
      };
    });
  }

  // Comments are visible to active members only (never to anonymous visitors).
  let comments: CommentView[] = [];
  if (user?.status === "active") {
    const supabase = await createClient();
    const { data: rows } = await supabase
      .from("request_comments")
      .select("id, parent_id, author_id, body, created_at, edited_at")
      .eq("request_id", r.id)
      .is("deleted_at", null)
      .order("created_at")
      .limit(200);
    const authorIds = [...new Set((rows ?? []).map((c) => c.author_id))];
    const { data: people } = authorIds.length
      ? await supabase
          .from("member_directory")
          .select("id, display_name, is_staff")
          .in("id", authorIds)
      : { data: [] };
    const fmt = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    });
    comments = (rows ?? []).map((c) => {
      const who = people?.find((p) => p.id === c.author_id);
      return {
        id: c.id,
        parentId: c.parent_id,
        authorId: c.author_id,
        authorName: who?.display_name ?? t("comments.someone"),
        authorIsStaff: Boolean(who?.is_staff),
        body: c.body,
        when: fmt.format(new Date(c.created_at)),
        edited: Boolean(c.edited_at),
      };
    });
  }

  const url = `${publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/opportunities/${r.slug}`;
  const coordinator = getCoordinators()[0];

  return (
    <div className="container-page max-w-3xl space-y-6 py-8 sm:py-10">
      <Link
        href="/opportunities"
        className="inline-flex min-h-10 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />{" "}
        {t("opportunities.back")}
      </Link>
      <RequestPublicView
        r={r}
        locale={locale}
        languages={reference.languages}
      />

      {user?.status === "active" ? (
        <Comments
          requestId={r.id}
          slug={r.slug}
          comments={comments}
          me={user.id}
          canModerate={can(user, "comments.moderate")}
        />
      ) : (
        <p className="rounded-2xl border border-dashed p-4 text-muted-foreground">
          {t("comments.loginToJoin")}
        </p>
      )}

      <section
        aria-labelledby="share-title"
        className="space-y-3 rounded-2xl border bg-card p-5"
      >
        <h2 id="share-title" className="font-sans text-lg font-semibold">
          {t("opportunities.shareTitle")}
        </h2>
        <TrackedShareButtons
          requestId={r.id}
          url={url}
          title={r.title}
          signedIn={Boolean(user)}
        />
      </section>

      <p className="text-muted-foreground">
        {t("opportunities.questions")}{" "}
        <a
          href={whatsappLink(coordinator.phone, `${r.title} — ${url}`)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-4"
        >
          <MessageCircle className="size-4" aria-hidden="true" />{" "}
          {t("opportunities.askCoordinator")}
        </a>
      </p>

      {/* Sticky primary action on phones. */}
      <div className="sticky bottom-3 rounded-2xl border bg-card p-4 shadow-lg">
        {user ? (
          <InterestPanel
            requestId={r.id}
            dates={dateOptions}
            state={interest}
            accountStatus={user.status}
          />
        ) : (
          // Someone who scanned a poster (or followed a shared link): invite them to join.
          <div className="space-y-3 text-center">
            <p className="font-sans text-lg font-semibold">
              {t("opportunities.joinTitle")}
            </p>
            <p className="text-muted-foreground">
              {t("opportunities.joinBody")}
            </p>
            <Button asChild size="lg" className="w-full">
              <Link
                href={`/signup?next=${encodeURIComponent(`/opportunities/${r.slug}`)}`}
              >
                <HeartHandshake aria-hidden="true" />{" "}
                {t("opportunities.joinCta")}
              </Link>
            </Button>
            <p className="text-sm">
              {t("opportunities.alreadyVolunteer")}{" "}
              <Link
                href={`/login?next=${encodeURIComponent(`/opportunities/${r.slug}`)}`}
                className="font-semibold text-primary underline underline-offset-4"
              >
                {t("opportunities.loginToHelp")}
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
