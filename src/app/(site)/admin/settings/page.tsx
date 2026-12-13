import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { EngagementSettingsForm, type Thresholds } from "@/components/admin/engagement-settings";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settingsAdmin");
  return { title: t("title"), robots: { index: false } };
}

const DEFAULTS: Thresholds = { new_days: 14, no_login_days: 30, no_activity_days: 60, no_interest_days: 90 };
const LEVELS = ["new", "engaged", "active", "low_engagement", "inactive", "archived"] as const;

export default async function AdminSettingsPage() {
  const user = await requireStaff("/admin/settings");
  if (!can(user, "settings.manage")) redirect("/admin");
  const t = await getTranslations();
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("key, value").like("key", "engagement.%");
  const values = { ...DEFAULTS };
  for (const row of data ?? []) {
    const k = row.key.replace("engagement.", "") as keyof Thresholds;
    const n = Number(typeof row.value === "string" ? row.value : JSON.stringify(row.value));
    if (k in values && Number.isInteger(n) && n > 0) values[k] = n;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">{t("settingsAdmin.title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("settingsAdmin.lead")}</p>
      </div>
      <section aria-labelledby="eng-title" className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 id="eng-title" className="font-sans text-xl font-semibold">
          {t("settingsAdmin.engagementTitle")}
        </h2>
        <p className="text-muted-foreground">{t("settingsAdmin.engagementLead")}</p>
        <EngagementSettingsForm initial={values} />
      </section>
      <section aria-labelledby="levels-title" className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 id="levels-title" className="font-sans text-xl font-semibold">
          {t("settingsAdmin.levelsTitle")}
        </h2>
        <dl className="space-y-3">
          {LEVELS.map((l) => (
            <div key={l}>
              <dt className="font-semibold">{t(`admin.engagement.${l}`)}</dt>
              <dd className="text-muted-foreground">{t(`settingsAdmin.level.${l}`, values)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">{t("settingsAdmin.schedule")}</p>
      </section>
    </div>
  );
}
