"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { BellOff, BellRing, Download, Plus, Share, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { removePushSubscriptionAction, savePushSubscriptionAction, sendTestPushAction } from "@/app/(site)/settings/push-actions";
import { Button } from "@/components/ui/button";

type State = "checking" | "unsupported" | "ios-install" | "denied" | "off" | "on";
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function platform(): "ios" | "android" | "desktop" | "other" {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (/Windows|Macintosh|Linux/i.test(ua)) return "desktop";
  return "other";
}

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

/**
 * Phone notifications. Permission is only requested after the person taps the button
 * (never on page load). iPhone needs the app on the Home Screen first (iOS 16.4+).
 */
export function PushSetup({ vapidKey }: { vapidKey: string | undefined }) {
  const t = useTranslations("push");
  const tp = useTranslations("pwa");
  const [state, setState] = React.useState<State>("checking");
  const [busy, setBusy] = React.useState(false);
  const [installEvent, setInstallEvent] = React.useState<InstallEvent | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    (async () => {
      let next: State;
      if (platform() === "ios" && !isStandalone()) next = "ios-install";
      else if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window) || !vapidKey) next = "unsupported";
      else if (Notification.permission === "denied") next = "denied";
      else {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = await reg?.pushManager.getSubscription();
        next = sub && Notification.permission === "granted" ? "on" : "off";
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, [vapidKey]);

  async function turnOn() {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey!) });
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const res = await savePushSubscriptionAction({ endpoint: json.endpoint, keys: json.keys, platform: platform(), userAgent: navigator.userAgent });
      if (!res.ok) throw new Error(res.error);
      setState("on");
      toast.success(t("enabled"));
    } catch {
      toast.error(t("failed"));
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await removePushSubscriptionAction(sub.endpoint);
      await sub.unsubscribe();
    }
    setBusy(false);
    setState("off");
    toast.success(t("disabled"));
  }

  return (
    <div className="space-y-4">
      {state === "ios-install" ? (
        <div className="space-y-3 rounded-xl border border-accent/60 bg-accent-soft p-4">
          <p className="flex items-center gap-2 font-semibold">
            <Smartphone className="size-5" aria-hidden="true" /> {tp("iosTitle")}
          </p>
          <ol className="space-y-3">
            {[
              { icon: Share, text: tp("iosStep1") },
              { icon: Plus, text: tp("iosStep2") },
              { icon: BellRing, text: tp("iosStep3") },
            ].map((s, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card font-bold" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="flex-1 pt-1">
                  <s.icon className="mr-1 inline size-4" aria-hidden="true" /> {s.text}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-sm">{tp("iosNote")}</p>
        </div>
      ) : null}

      {state === "unsupported" ? <p className="text-muted-foreground">{t("unsupported")}</p> : null}
      {state === "denied" ? <p className="rounded-xl bg-secondary p-3">{t("denied")}</p> : null}
      {state === "off" ? (
        <div className="space-y-2">
          <p className="text-muted-foreground">{t("offHint")}</p>
          <Button onClick={turnOn} loading={busy}>
            <BellRing aria-hidden="true" /> {t("turnOn")}
          </Button>
        </div>
      ) : null}
      {state === "on" ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full font-medium text-primary">{t("on")}</p>
          <Button
            variant="outline"
            onClick={async () => {
              const res = await sendTestPushAction(t("testTitle"), t("testBody"));
              if (res.ok) toast.success(t("testSent"));
              else toast.error(t("failed"));
            }}
          >
            {t("test")}
          </Button>
          <Button variant="ghost" onClick={turnOff} loading={busy}>
            <BellOff aria-hidden="true" /> {t("turnOff")}
          </Button>
        </div>
      ) : null}

      {installEvent ? (
        <div className="space-y-2 rounded-xl border p-4">
          <p className="font-semibold">{tp("installTitle")}</p>
          <p className="text-sm text-muted-foreground">{tp("installBody")}</p>
          <Button
            variant="outline"
            onClick={async () => {
              await installEvent.prompt();
              await installEvent.userChoice;
              setInstallEvent(null);
            }}
          >
            <Download aria-hidden="true" /> {tp("installButton")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
