"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { ToggleRow } from "@/components/ui/choice-chips";
import { Button } from "@/components/ui/button";
import { saveNotificationPrefsAction } from "@/app/(site)/settings/actions";
import { ALL_ON, switchedOff, type NotificationPrefs } from "@/lib/push/device";

type Prefs = NotificationPrefs;

const TOPICS = ["new_requests", "urgent_requests", "reminders", "mentions", "direct_messages", "announcements"] as const;

export function NotificationPrefsForm({ initial }: { initial: Prefs }) {
  const t = useTranslations();
  const [prefs, setPrefs] = React.useState(initial);
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof Prefs) => (v: boolean) => setPrefs((p) => ({ ...p, [k]: v }));

  async function save(next: Prefs = prefs) {
    setSaving(true);
    const res = await saveNotificationPrefsAction(next).catch(() => null);
    setSaving(false);
    if (res?.ok) toast.success(t("settings.saved"));
    else toast.error(t(res ? `errors.${res.error}` : "errors.network"));
  }

  return (
    <div className="space-y-6">
      {switchedOff(prefs).length ? (
        <div className="space-y-3 rounded-xl border border-accent/60 bg-accent-soft p-4">
          <p className="font-semibold">{t("settings.someOff")}</p>
          <Button
            loading={saving}
            onClick={() => {
              setPrefs(ALL_ON);
              void save(ALL_ON);
            }}
          >
            <BellRing aria-hidden="true" /> {t("push.turnOnAll")}
          </Button>
        </div>
      ) : null}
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
      <Button size="lg" onClick={() => save()} loading={saving} loadingText={t("common.saving")}>
        {t("common.save")}
      </Button>
    </div>
  );
}
