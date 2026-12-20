"use client";

import { useTranslations } from "next-intl";
import type { Device, PushStatus } from "@/lib/push/device";

/** Which step-by-step guide fits this phone and this problem. */
function guideFor(status: PushStatus, device: Device): string | null {
  switch (status) {
    case "ios-install":
      return "iosInstall";
    case "ios-safari":
      return "iosSafari";
    case "ios-update":
      return "iosUpdate";
    case "android-chrome":
      return "androidChrome";
    case "blocked":
      if (device.os === "ios") return "blockedIos";
      if (device.os === "android") return device.standalone ? "blockedAndroidApp" : "blockedAndroid";
      return "blockedDesktop";
    default:
      return null;
  }
}

export function Steps({ guide }: { guide: string }) {
  const t = useTranslations("push");
  const steps = Object.values(t.raw(`help.${guide}`) as Record<string, string>);
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => (
        <li key={i} className="flex items-start gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card font-bold" aria-hidden="true">
            {i + 1}
          </span>
          <span className="min-w-0 flex-1 pt-1">{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function PushHelp({ status, device }: { status: PushStatus; device: Device }) {
  const t = useTranslations("push");
  const guide = guideFor(status, device);
  if (!guide) return null;
  return (
    <div className="space-y-3 rounded-xl border border-accent/60 bg-accent-soft p-4">
      <p className="font-semibold">{t(`why.${guide}`)}</p>
      <Steps guide={guide} />
    </div>
  );
}

/** Shown after a test: the usual reasons a phone stays silent even though everything is on. */
export function NotArriving({ device }: { device: Device }) {
  const t = useTranslations("push");
  const guide = device.os === "ios" ? "silentIos" : device.os === "android" ? "silentAndroid" : "silentDesktop";
  return (
    <details className="rounded-xl border p-4">
      <summary className="min-h-6 cursor-pointer font-semibold">{t("notArriving")}</summary>
      <div className="mt-3 rounded-xl bg-secondary p-3">
        <Steps guide={guide} />
      </div>
    </details>
  );
}
