import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("errors");
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <Compass className="size-14 text-primary" aria-hidden="true" />
      <h1 className="text-3xl font-semibold">{t("notFoundTitle")}</h1>
      <p className="max-w-md text-lg text-muted-foreground">{t("notFoundBody")}</p>
      <Button asChild size="lg">
        <Link href="/">{t("goHome")}</Link>
      </Button>
    </main>
  );
}
