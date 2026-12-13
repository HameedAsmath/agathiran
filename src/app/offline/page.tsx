import { getTranslations } from "next-intl/server";
import { WifiOff } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";

/** Cached by the service worker and shown when a navigation fails offline. */
export default async function OfflinePage() {
  const t = await getTranslations("offline");
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-20 text-center">
      <LogoMark className="size-14" />
      <WifiOff className="size-12 text-muted-foreground" aria-hidden="true" />
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="max-w-md text-lg text-muted-foreground">{t("body")}</p>
    </main>
  );
}
