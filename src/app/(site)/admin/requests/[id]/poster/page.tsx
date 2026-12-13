import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { getCoordinators } from "@/lib/site";
import { posterConfigSchema, type PosterConfig, type PosterData } from "@/lib/poster/config";
import type { PosterStrings } from "@/lib/poster/render";
import { PosterDesigner } from "@/components/requests/poster-designer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("poster");
  return { title: t("title"), robots: { index: false } };
}

export default async function PosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await requireStaff(`/admin/requests/${id}/poster`);
  const supabase = await createClient();

  // Only PUBLIC columns are loaded — the poster can never show private details.
  const { data: r } = await supabase
    .from("requests")
    .select("id, slug, title, urgency, place_name, city, volunteers_needed, default_start_time, default_end_time, category:assistance_categories(name_en, name_ta), district:districts(name_en), dates:request_dates(on_date, start_time, end_time, subject, volunteers_needed, status)")
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();

  const [{ data: templates }, { data: last }] = await Promise.all([
    supabase.from("poster_templates").select("id, key, name, layout, config, is_default").eq("is_active", true).order("is_default", { ascending: false }).order("name"),
    supabase.from("generated_posters").select("overrides").eq("request_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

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
      subject: d.subject,
      needed: d.volunteers_needed ?? r.volunteers_needed,
    }));
  const total = dates.reduce((s, d) => s + d.needed, 0) || r.volunteers_needed;
  const coordinator = getCoordinators()[0];
  const data: PosterData = {
    title: r.title,
    categoryEn: r.category?.name_en ?? "",
    categoryTa: r.category?.name_ta ?? "",
    urgent: r.urgency === "urgent",
    dates,
    placeEn: [r.place_name, r.city ?? r.district?.name_en].filter(Boolean).join(", ") || null,
    totalNeeded: total,
    url: `${publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/opportunities/${r.slug}`,
    contactName: coordinator.name,
    contactPhone: coordinator.phone,
  };
  const strings: PosterStrings = {
    en: { headline: tEn("headline", { category: data.categoryEn }), needed: tEn("needed", { count: total }), scan: tEn("scan"), contact: tEn("contact"), urgent: tEn("urgent"), trust: tEn("trust"), tagline: tEn("tagline") },
    ta: { headline: tTa("headline", { category: data.categoryTa }), needed: tTa("needed", { count: total }), scan: tTa("scan"), contact: tTa("contact"), urgent: tTa("urgent"), trust: tTa("trust"), tagline: tTa("tagline") },
  };

  const tpl = (templates ?? []).map((x) => {
    const c = (x.config ?? {}) as Record<string, unknown>;
    return { id: x.id, key: x.key, name: x.name, config: posterConfigSchema.parse({ ...c, layout: x.layout === "card" ? "classic" : x.layout }) };
  });
  const lastConfig = posterConfigSchema.safeParse(last?.overrides);
  const initial: PosterConfig = lastConfig.success ? lastConfig.data : (tpl[0]?.config ?? posterConfigSchema.parse({}));

  return (
    <div className="space-y-5">
      <Link href={`/admin/requests/${id}`} className="inline-flex min-h-10 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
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
      />
    </div>
  );
}
