"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Error boundary: friendly message, retry, never shows the raw error. */
export default function ErrorBoundary({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations();
  useEffect(() => {
    // Only the digest is logged — it maps to server logs without exposing details.
    console.error("Page error", error.digest ?? "");
  }, [error]);

  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <LifeBuoy className="size-14 text-primary" aria-hidden="true" />
      <h1 className="text-3xl font-semibold">{t("errors.errorTitle")}</h1>
      <p className="max-w-md text-lg text-muted-foreground">{t("errors.errorBody")}</p>
      <Button size="lg" onClick={() => retry()}>
        {t("common.tryAgain")}
      </Button>
    </main>
  );
}
