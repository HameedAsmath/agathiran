import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

/** Previous / next links for a list split over several pages. */
export async function Pager({ page, pages, base }: { page: number; pages: number; base: string }) {
  const t = await getTranslations("admin");
  if (pages <= 1) return null;
  const href = (p: number) => (p === 1 ? base : `${base}?page=${p}`);
  return (
    <nav aria-label={t("pagination")} className="flex items-center justify-between gap-3">
      {page > 1 ? (
        <Button asChild variant="outline">
          <Link href={href(page - 1)}>{t("previous")}</Link>
        </Button>
      ) : (
        <span />
      )}
      <span className="text-sm">{t("pageOf", { page, pages })}</span>
      {page < pages ? (
        <Button asChild variant="outline">
          <Link href={href(page + 1)}>{t("next")}</Link>
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
