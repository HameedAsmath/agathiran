import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ShieldCheck } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal");
  return { title: t("privacyTitle") };
}

export default async function PrivacyPage() {
  const t = await getTranslations("legal");
  const points = ["privacy1", "privacy2", "privacy3", "privacy4", "privacy5", "privacy6", "privacy7"] as const;
  return (
    <article className="container-page max-w-3xl py-12">
      <h1 className="flex items-center gap-3 text-3xl font-semibold sm:text-4xl">
        <ShieldCheck className="size-9 text-primary" aria-hidden="true" />
        {t("privacyTitle")}
      </h1>
      <ul className="mt-8 space-y-4 text-lg">
        {points.map((p) => (
          <li key={p} className="rounded-xl border bg-card p-5">
            {t(p)}
          </li>
        ))}
      </ul>
    </article>
  );
}
