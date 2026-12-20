"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, BellOff, BellRing, CircleCheck } from "lucide-react";
import { toast } from "sonner";
import { saveNotificationPrefsAction } from "@/app/(site)/settings/actions";
import { Button } from "@/components/ui/button";
import type { PushInfo } from "@/lib/data/push";
import { ALL_ON, reminderFor, switchedOff } from "@/lib/push/device";
import { TestPushButton } from "./push-setup";
import { readFlag, usePush, writeFlag } from "./use-push";

const SNOOZE = "agt_push_reminder";
const SNOOZE_DAYS = 3;

/**
 * Front-page reminder: says what stops this person's notifications and how to fix it.
 * "Not now" hides that one reason for a few days; a different problem still shows.
 */
export function NotificationReminder({ info }: { info: PushInfo }) {
  const t = useTranslations("push");
  const ts = useTranslations("settings");
  const router = useRouter();
  const { status, device, busy, turnOn } = usePush({ vapidKey: info.vapidKey, endpoints: info.endpoints, wanted: info.prefs.push_enabled });
  const [justOn, setJustOn] = React.useState(false);
  const [hidden, setHidden] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  if (!device) return null;
  // A phone switched off in Settings is handled by "off"; don't name it twice.
  const reason = reminderFor(status, device, info.prefs, info.hasPhone);

  if (justOn && status === "on") {
    return (
      <section aria-label={t("enabled")} className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/40 bg-primary-soft p-4 sm:p-5">
        <CircleCheck className="size-6 shrink-0 text-primary" aria-hidden="true" />
        <p className="min-w-0 flex-1 basis-56 font-semibold">{t("enabledCheck")}</p>
        <div className="flex flex-wrap gap-2">
          <TestPushButton />
          <Button variant="ghost" onClick={() => setJustOn(false)}>
            {t("done")}
          </Button>
        </div>
      </section>
    );
  }

  if (!reason || hidden === reason || snoozed(reason)) return null;

  const off = switchedOff(info.prefs).map((k) => (k === "push_enabled" ? ts("push") : k === "email_enabled" ? ts("email") : ts(`topic.${k}`)));

  return (
    <section aria-labelledby="notif-reminder" className="rounded-2xl border-2 border-accent/60 bg-accent-soft p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-card text-primary">
          <BellOff className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-1">
            <h2 id="notif-reminder" className="font-sans text-lg font-semibold leading-snug">
              {t(`remind.${reason}.title`)}
            </h2>
            <p>{reason === "partial" ? t("remind.partial.body", { list: off.join(", ") }) : t(`remind.${reason}.body`)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {reason === "off" ? (
              <Button
                loading={busy}
                onClick={async () => {
                  const r = await turnOn();
                  if (r === "on") {
                    setJustOn(true);
                    router.refresh();
                  } else if (r === "failed") toast.error(t("failed"));
                }}
              >
                <BellRing aria-hidden="true" /> {t("turnOnNow")}
              </Button>
            ) : reason === "partial" ? (
              <Button
                loading={saving}
                onClick={async () => {
                  setSaving(true);
                  const res = await saveNotificationPrefsAction(ALL_ON).catch(() => null);
                  setSaving(false);
                  if (res?.ok) {
                    toast.success(t("allOn"));
                    router.refresh();
                  } else toast.error(t("failed"));
                }}
              >
                <BellRing aria-hidden="true" /> {t("turnOnAll")}
              </Button>
            ) : reason === "desktop" ? null : (
              <Button asChild>
                <Link href="/settings#phone-notifications">
                  {t("showHow")} <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() => {
                writeFlag(SNOOZE, `${reason}:${Date.now() + SNOOZE_DAYS * 864e5}`);
                setHidden(reason);
              }}
            >
              {t("notNow")}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function snoozed(reason: string) {
  const [what, until] = (readFlag(SNOOZE) ?? "").split(":");
  return what === reason && Number(until) > Date.now();
}
