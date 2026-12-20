import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/session";
import { getPushInfo } from "@/lib/data/push";
import { NotificationPrefsForm } from "@/components/volunteer/notification-prefs-form";
import { DisplaySettingsMenu, LanguageToggle } from "@/components/layout/preferences-menu";
import { COMFORT_COOKIE } from "@/lib/preferences";
import { PushSetup } from "@/components/pwa/push-setup";
import { BackButton } from "@/components/layout/back-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings");
  return { title: t("title") };
}

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const t = await getTranslations("settings");
  const { prefs, vapidKey, endpoints } = await getPushInfo(user.id);
  const comfort = (await cookies()).get(COMFORT_COOKIE)?.value === "large";

  return (
    <div className="container-page max-w-2xl space-y-8 py-8 sm:py-12">
      <BackButton fallback={user.isStaff ? "/admin" : "/dashboard"} className="-mb-4" />
      <h1 className="text-3xl font-semibold sm:text-4xl">{t("title")}</h1>
      <section aria-labelledby="display-title" className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 id="display-title" className="font-sans text-xl font-semibold">
          {t("display")}
        </h2>
        <p className="text-muted-foreground">{t("displayHint")}</p>
        <div className="flex items-center gap-3">
          <LanguageToggle />
          <DisplaySettingsMenu comfort={comfort} />
        </div>
      </section>
      <section id="phone-notifications" aria-labelledby="push-title" className="scroll-mt-20 space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 id="push-title" className="font-sans text-xl font-semibold">
          {t("phoneNotifications")}
        </h2>
        <PushSetup vapidKey={vapidKey} endpoints={endpoints} wanted={prefs.push_enabled} />
      </section>
      <section aria-labelledby="notif-title" className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 id="notif-title" className="font-sans text-xl font-semibold">
          {t("notifications")}
        </h2>
        {/* The key refreshes the switches when they change elsewhere on the page. */}
        <NotificationPrefsForm key={JSON.stringify(prefs)} initial={prefs} />
      </section>
    </div>
  );
}
