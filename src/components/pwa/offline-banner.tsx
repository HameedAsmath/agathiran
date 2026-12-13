"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** Persistent, screen-reader-announced banner while offline. */
export function OfflineBanner() {
  const t = useTranslations("offline");
  const online = React.useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const wasOffline = React.useRef(false);

  React.useEffect(() => {
    if (!online) wasOffline.current = true;
    else if (wasOffline.current) {
      wasOffline.current = false;
      toast.success(t("backOnline"));
    }
  }, [online, t]);

  return (
    <div role="status" aria-live="polite">
      {online ? null : (
        <div className="flex items-center justify-center gap-2 bg-foreground px-4 py-2.5 text-center text-sm font-semibold text-background">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          {t("banner")}
        </div>
      )}
    </div>
  );
}
