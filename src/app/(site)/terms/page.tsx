import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal");
  return { title: t("termsTitle") };
}

export default async function TermsPage() {
  const t = await getTranslations("legal");
  const points = ["terms1", "terms2", "terms3", "terms4"] as const;
  return (
    <article className="container-page max-w-3xl py-12">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t("termsTitle")}</h1>
      <ol className="mt-8 list-decimal space-y-4 pl-6 text-lg">
        {points.map((p) => (
          <li key={p}>{t(p)}</li>
        ))}
      </ol>
    </article>
  );
}
