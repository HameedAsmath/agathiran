"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BellOff, BellRing, CircleCheck, Download } from "lucide-react";
import { toast } from "sonner";
import { sendTestPushAction } from "@/app/(site)/settings/push-actions";
import { Button } from "@/components/ui/button";
import { NotArriving, PushHelp } from "./push-help";
import { usePush } from "./use-push";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function TestPushButton({ onSent }: { onSent?: () => void }) {
  const t = useTranslations("push");
  const [busy, setBusy] = React.useState(false);
  return (
    <Button
      variant="outline"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        const res = await sendTestPushAction(t("testTitle"), t("testBody")).catch(() => null);
        setBusy(false);
        if (res?.ok) {
          toast.success(t("testSent"));
          onSent?.();
        } else toast.error(t("testFailed"));
      }}
    >
      {t("test")}
    </Button>
  );
}

/** Phone notifications in Settings: the state of this device, and exactly how to fix it. */
export function PushSetup({ vapidKey, endpoints, wanted }: { vapidKey: string | undefined; endpoints: string[]; wanted: boolean }) {
  const t = useTranslations("push");
  const tp = useTranslations("pwa");
  const router = useRouter();
  const { status, device, busy, turnOn, turnOff } = usePush({ vapidKey, endpoints, wanted });
  const [installEvent, setInstallEvent] = React.useState<InstallEvent | null>(null);

  React.useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  return (
    <div className="space-y-4">
      {status === "unsupported" ? <p className="text-muted-foreground">{t("unsupported")}</p> : null}
      {status === "unavailable" ? <p className="text-muted-foreground">{t("unavailable")}</p> : null}
      {device ? <PushHelp status={status} device={device} /> : null}

      {status === "off" ? (
        <div className="space-y-2">
          <p className="text-muted-foreground">{t("offHint")}</p>
          <Button
            loading={busy}
            onClick={async () => {
              const r = await turnOn();
              if (r === "on") {
                toast.success(t("enabled"));
                router.refresh();
              } else if (r === "failed") toast.error(t("failed"));
            }}
          >
            <BellRing aria-hidden="true" /> {t("turnOn")}
          </Button>
        </div>
      ) : null}

      {status === "on" && device ? (
        <div className="space-y-3">
          <p className="flex items-center gap-2 font-medium text-primary">
            <CircleCheck className="size-5 shrink-0" aria-hidden="true" /> {t("on")}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <TestPushButton />
            <Button
              variant="ghost"
              loading={busy}
              onClick={async () => {
                await turnOff();
                toast.success(t("disabled"));
                router.refresh();
              }}
            >
              <BellOff aria-hidden="true" /> {t("turnOff")}
            </Button>
          </div>
          <NotArriving device={device} />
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
