"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Copy, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const noop = () => () => {};

/** Native share sheet where available, WhatsApp, and copy link. Never claims a share was viewed. */
export function ShareButtons({ url, title, onShared }: { url: string; title: string; onShared?: (channel: "native" | "whatsapp" | "copy_link") => void }) {
  const t = useTranslations("share");
  const canNativeShare = React.useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  const text = t("message", { title });

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t("label")}>
      {canNativeShare ? (
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.share({ title, text, url });
              onShared?.("native");
            } catch {
              /* user cancelled */
            }
          }}
        >
          <Share2 aria-hidden="true" /> {t("share")}
        </Button>
      ) : null}
      <Button asChild variant="outline">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onShared?.("whatsapp")}
        >
          <MessageCircle aria-hidden="true" /> {t("whatsapp")}
        </a>
      </Button>
      <Button
        variant="outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            toast.success(t("copied"));
            onShared?.("copy_link");
          } catch {
            toast.error(t("copyFailed"));
          }
        }}
      >
        <Copy aria-hidden="true" /> {t("copy")}
      </Button>
    </div>
  );
}
