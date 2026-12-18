import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { NotificationPrefsForm } from "@/components/volunteer/notification-prefs-form";
import { DisplaySettingsMenu, LanguageToggle } from "@/components/layout/preferences-menu";
import { COMFORT_COOKIE } from "@/lib/preferences";
import { PushSetup } from "@/components/pwa/push-setup";
import { publicEnv } from "@/lib/env";
import { BackButton } from "@/components/layout/back-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings");
  return { title: t("title") };
}

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const t = await getTranslations("settings");
  const supabase = await createClient();
  const { data } = await supabase.from("notification_preferences").select("*").eq("user_id", user.id).maybeSingle();
  const comfort = (await cookies()).get(COMFORT_COOKIE)?.value === "large";

  const prefs = {
    email_enabled: data?.email_enabled ?? true,
    push_enabled: data?.push_enabled ?? true,
    new_requests: data?.new_requests ?? true,
    urgent_requests: data?.urgent_requests ?? true,
    mentions: data?.mentions ?? true,
    direct_messages: data?.direct_messages ?? true,
    announcements: data?.announcements ?? true,
    reminders: data?.reminders ?? true,
  };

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
      <section aria-labelledby="push-title" className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 id="push-title" className="font-sans text-xl font-semibold">
          {t("phoneNotifications")}
        </h2>
        <PushSetup vapidKey={publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY} />
      </section>
      <section aria-labelledby="notif-title" className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 id="notif-title" className="font-sans text-xl font-semibold">
          {t("notifications")}
        </h2>
        <NotificationPrefsForm initial={prefs} />
      </section>
    </div>
  );
}
