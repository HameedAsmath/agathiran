import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { getCoordinators } from "@/lib/site";
import {
  posterConfigSchema,
  type PosterConfig,
  type PosterData,
} from "@/lib/poster/config";
import type { PosterStrings } from "@/lib/poster/render";
import { PosterDesigner } from "@/components/requests/poster-designer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("poster");
  return { title: t("title"), robots: { index: false } };
}

export default async function PosterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await requireStaff(`/admin/requests/${id}/poster`);
  const supabase = await createClient();

  // Only PUBLIC columns are loaded — the poster can never show private details.
  const { data: r } = await supabase
    .from("requests")
    .select(
      "id, slug, title, urgency, place_name, area, city, category_id, writing_language, volunteers_needed, default_start_time, default_end_time, exam_name, pages_or_material, travel_from, travel_to, category:assistance_categories(key, name_en, name_ta), district:districts(name_en), dates:request_dates(on_date, start_time, end_time, subject, volunteers_needed, writing_language, status)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();

  const [
    { data: templates },
    { data: last },
    { data: libRows },
    { data: langRows },
  ] = await Promise.all([
    supabase
      .from("poster_templates")
      .select("id, key, name, layout, config, is_default")
      .eq("is_active", true)
      .order("is_default", { ascending: false })
      .order("name"),
    supabase
      .from("generated_posters")
      .select("overrides")
      .eq("request_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("poster_images")
      .select("id, storage_path, label, category_id, is_default")
      .order("created_at", { ascending: false }),
    supabase.from("languages").select("code, name_en, name_ta"),
  ]);
  const langName = new Map((langRows ?? []).map((l) => [l.code, l]));

  // Picture library (public bucket — poster pictures are never private).
  const base = publicEnv().NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
  const library = (libRows ?? []).map((x) => ({
    id: x.id,
    label: x.label,
    url: `${base}/storage/v1/object/public/poster-art/${x.storage_path}`,
    categoryId: x.category_id,
    isDefault: x.is_default,
  }));
  // Each kind of help has its own wording and built-in picture.
  const kind = kindStyle(r.category?.key);
  const BUILTIN = kind.picture;
  // "Automatic" picture: the one a Super Admin set for this kind of help, else the kind's built-in.
  const autoImage =
    library.find((x) => x.categoryId === r.category_id)?.url ?? BUILTIN;

  const locale = await getLocale();
  const [tEn, tTa, t] = await Promise.all([
    getTranslations({ locale: "en", namespace: "poster.text" }),
    getTranslations({ locale: "ta", namespace: "poster.text" }),
    getTranslations("poster"),
  ]);

  const dates = (r.dates ?? [])
    .filter((d) => d.status === "scheduled")
    .sort((a, b) => a.on_date.localeCompare(b.on_date))
    .map((d) => ({
      date: d.on_date,
      start: (d.start_time ?? r.default_start_time)?.slice(0, 5) ?? null,
      end: (d.end_time ?? r.default_end_time)?.slice(0, 5) ?? null,
      // Per-day subject/task, else the request's own detail for this kind of help.
      subject: d.subject || kind.detail(r),
      needed: d.volunteers_needed ?? r.volunteers_needed,
      languageEn:
        langName.get(d.writing_language ?? r.writing_language ?? "")?.name_en ??
        null,
      languageTa:
        langName.get(d.writing_language ?? r.writing_language ?? "")?.name_ta ??
        null,
    }));
  const total = dates.reduce((s, d) => s + d.needed, 0) || r.volunteers_needed;
  const coordinator = getCoordinators()[0];
  const data: PosterData = {
    title: r.title,
    categoryEn: r.category?.name_en ?? "",
    categoryTa: r.category?.name_ta ?? "",
    urgent: r.urgency === "urgent",
    dates,
    placeEn:
      [r.place_name, r.city ?? r.district?.name_en]
        .filter(Boolean)
        .join(", ") || null,
    totalNeeded: total,
    url: `${publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/opportunities/${r.slug}`,
    contactName: coordinator.name,
    contactPhone: coordinator.phone,
    venueName: r.place_name ?? null,
    // Area, city and district — split on commas so a repeated town appears once.
    venueAddress:
      [
        ...new Map(
          [r.area, r.city, r.district?.name_en]
            .flatMap((v) => (v ?? "").split(","))
            .map((v) => v.trim())
            .filter(Boolean)
            .map((v) => [v.toLowerCase(), v] as const),
        ).values(),
      ].join(", ") || null,
    contacts: getCoordinators(),
  };
  const hasLanguage = dates.some((d) => d.languageEn);
  const appeal = (tx: typeof tEn, category: string) => ({
    volunteersNeeded: tx("appeal.volunteersNeeded"),
    urgent: tx("appeal.urgent"),
    colDate: tx("appeal.colDate"),
    colSubject: tx(`appeal.${kind.col}`),
    colLanguage: tx(hasLanguage ? "appeal.colLanguage" : "appeal.colNeeded"),
    time: tx(`appeal.${kind.time}`),
    venue: tx(`appeal.${kind.venue}`),
    appeal: tx("appeal.appeal"),
    canHelp: tx("appeal.canHelp"),
    scanApply: tx("appeal.scanApply"),
    contacts: tx("appeal.contacts"),
    footer: tx("appeal.footer"),
    unitOne: tx(`appeal.${kind.unit}One`),
    unitMany: tx.raw(`appeal.${kind.unit}Many`) as string,
    moreDates: tx.raw("appeal.moreDates") as string,
    timesVary: tx("appeal.timesVary"),
    trust: tx("trust"),
    tagline: tx("tagline"),
    headline: tx("appeal.headline", { category }),
  });
  const strings: PosterStrings = {
    en: {
      headline: tEn("headline", { category: data.categoryEn }),
      needed: tEn("needed", { count: total }),
      scan: tEn("scan"),
      contact: tEn("contact"),
      urgent: tEn("urgent"),
      trust: tEn("trust"),
      tagline: tEn("tagline"),
      appeal: appeal(tEn, data.categoryEn),
    },
    ta: {
      headline: tTa("headline", { category: data.categoryTa }),
      needed: tTa("needed", { count: total }),
      scan: tTa("scan"),
      contact: tTa("contact"),
      urgent: tTa("urgent"),
      trust: tTa("trust"),
      tagline: tTa("tagline"),
      appeal: appeal(tTa, data.categoryTa),
    },
  };

  const tpl = (templates ?? []).map((x) => {
    const c = (x.config ?? {}) as Record<string, unknown>;
    return {
      id: x.id,
      key: x.key,
      name: x.name,
      config: posterConfigSchema.parse({
        ...c,
        layout: x.layout === "card" ? "classic" : x.layout,
      }),
    };
  });
  const lastConfig = posterConfigSchema.safeParse(last?.overrides);
  const initial: PosterConfig = lastConfig.success
    ? lastConfig.data
    : (tpl[0]?.config ?? posterConfigSchema.parse({}));

  return (
    <div className="space-y-5">
      <Link
        href={`/admin/requests/${id}`}
        className="inline-flex min-h-10 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> {r.title}
      </Link>
      <div>
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("lead")}</p>
      </div>
      <PosterDesigner
        requestId={id}
        slug={r.slug}
        data={data}
        strings={strings}
        templates={tpl}
        initial={initial}
        canManageTemplates={can(user, "posters.manage")}
        images={{ library, autoUrl: autoImage, builtinUrl: BUILTIN }}
        categoryId={r.category_id}
        categoryName={
          locale === "ta"
            ? (r.category?.name_ta ?? "")
            : (r.category?.name_en ?? "")
        }
        isSuperAdmin={user.isSuperAdmin}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Per kind of help: built-in picture, table/time wording, and which public
// request detail fills the table's middle column when a day has no subject.
// ---------------------------------------------------------------------------
type Detail = {
  exam_name: string | null;
  pages_or_material: string | null;
  travel_from: string | null;
  travel_to: string | null;
};
type KindStyle = {
  picture: string;
  time: string;
  col: string;
  unit: "scribe" | "reader" | "escort" | "volunteer";
  venue: string;
  detail: (r: Detail) => string | null;
};
const none = () => null;
const KINDS: Record<string, KindStyle> = {
  exam_scribe: {
    picture: "/images/poster/scribe.jpg",
    time: "examTime",
    col: "colSubject",
    unit: "scribe",
    venue: "venue",
    detail: (r) => r.exam_name,
  },
  reader: {
    picture: "/images/poster/reader.svg",
    time: "readingTime",
    col: "colMaterial",
    unit: "reader",
    venue: "venue",
    detail: (r) => r.pages_or_material,
  },
  travel_escort: {
    picture: "/images/poster/travel_escort.svg",
    time: "travelTime",
    col: "colRoute",
    unit: "escort",
    venue: "meetingPoint",
    detail: (r) =>
      r.travel_from || r.travel_to
        ? [r.travel_from, r.travel_to].filter(Boolean).join(" → ")
        : null,
  },
  audiobook_recording: {
    picture: "/images/poster/audiobook_recording.svg",
    time: "recordingTime",
    col: "colBook",
    unit: "reader",
    venue: "venue",
    detail: (r) => r.pages_or_material,
  },
  assignment_support: {
    picture: "/images/poster/assignment_support.svg",
    time: "time",
    col: "colTask",
    unit: "volunteer",
    venue: "venue",
    detail: none,
  },
  event_help: {
    picture: "/images/poster/event_help.svg",
    time: "eventTime",
    col: "colTask",
    unit: "volunteer",
    venue: "venue",
    detail: none,
  },
  other: {
    picture: "/images/poster/other.svg",
    time: "time",
    col: "colTask",
    unit: "volunteer",
    venue: "venue",
    detail: none,
  },
};
function kindStyle(key: string | null | undefined): KindStyle {
  return KINDS[key ?? ""] ?? KINDS.other;
}
