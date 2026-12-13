"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ToggleRow } from "@/components/ui/choice-chips";
import { Button } from "@/components/ui/button";
import { saveNotificationPrefsAction } from "@/app/(site)/settings/actions";

type Prefs = {
  email_enabled: boolean;
  push_enabled: boolean;
  new_requests: boolean;
  urgent_requests: boolean;
  mentions: boolean;
  direct_messages: boolean;
  announcements: boolean;
  reminders: boolean;
};

const TOPICS = ["new_requests", "urgent_requests", "reminders", "mentions", "direct_messages", "announcements"] as const;

export function NotificationPrefsForm({ initial }: { initial: Prefs }) {
  const t = useTranslations();
  const [prefs, setPrefs] = React.useState(initial);
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof Prefs) => (v: boolean) => setPrefs((p) => ({ ...p, [k]: v }));

  async function save() {
    setSaving(true);
    const res = await saveNotificationPrefsAction(prefs).catch(() => null);
    setSaving(false);
    if (res?.ok) toast.success(t("settings.saved"));
    else toast.error(t(res ? `errors.${res.error}` : "errors.network"));
  }

  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-base font-semibold">{t("settings.channels")}</legend>
        <p className="text-sm text-muted-foreground">{t("settings.inAppAlways")}</p>
        <ToggleRow label={t("settings.email")} checked={prefs.email_enabled} onChange={set("email_enabled")} />
        <ToggleRow label={t("settings.push")} description={t("settings.pushHint")} checked={prefs.push_enabled} onChange={set("push_enabled")} />
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-base font-semibold">{t("settings.topics")}</legend>
        {TOPICS.map((k) => (
          <ToggleRow key={k} label={t(`settings.topic.${k}`)} checked={prefs[k]} onChange={set(k)} />
        ))}
      </fieldset>
      <Button size="lg" onClick={save} loading={saving} loadingText={t("common.saving")}>
        {t("common.save")}
      </Button>
    </div>
  );
}
