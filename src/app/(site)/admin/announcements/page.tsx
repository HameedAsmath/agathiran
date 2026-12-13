import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getReferenceData, label } from "@/lib/data/reference";
import { AnnouncementComposer } from "@/components/admin/announcement-composer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("announce");
  return { title: t("title"), robots: { index: false } };
}

export default async function AnnouncementsPage() {
  const user = await requireStaff("/admin/announcements");
  if (!can(user, "messages.bulk")) redirect("/admin");
  const [t, locale, reference] = await Promise.all([getTranslations("announce"), getLocale(), getReferenceData()]);
  const supabase = await createClient();
  const [{ data: tags }, { data: requests }, { data: history }] = await Promise.all([
    supabase.from("tags").select("id, name").is("deleted_at", null).order("name"),
    supabase.from("requests").select("id, title").eq("status", "published").order("first_date").limit(50),
    supabase.from("admin_announcements").select("id, title, recipient_count, channels, sent_at, status").order("created_at", { ascending: false }).limit(15),
  ]);
  const fmt = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">{t("lead")}</p>
      </div>
      <AnnouncementComposer
        districts={reference.districts.map((d) => ({ value: String(d.id), label: label(d, locale) }))}
        languages={reference.languages.map((l) => ({ value: l.code, label: label(l, locale) }))}
        categories={reference.categories.map((c) => ({ value: String(c.id), label: label(c, locale) }))}
        tags={(tags ?? []).map((x) => ({ value: x.id, label: x.name }))}
        requests={(requests ?? []).map((r) => ({ value: r.id, label: r.title }))}
        template={t("template")}
      />
      <section aria-labelledby="history-title" className="rounded-2xl border bg-card p-5">
        <h2 id="history-title" className="font-sans text-xl font-semibold">
          {t("history")}
        </h2>
        {(history ?? []).length === 0 ? (
          <p className="mt-2 text-muted-foreground">{t("noHistory")}</p>
        ) : (
          <ul className="mt-3 divide-y">
            {(history ?? []).map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="font-medium">{h.title}</span>
                <span className="text-sm text-muted-foreground">
                  {t("recipients", { count: h.recipient_count })} · {h.sent_at ? fmt.format(new Date(h.sent_at)) : h.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
