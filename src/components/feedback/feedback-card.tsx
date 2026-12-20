import { getLocale, getTranslations } from "next-intl/server";
import { Quote } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Feedback } from "@/lib/data/feedback";

/** One person's words, in the reader's language when we have it, otherwise as they were given. */
export async function FeedbackCard({ item, short = false }: { item: Feedback; short?: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("feedback"), getLocale()]);
  const lang = (locale === "ta" ? item.quoteTa : item.quoteEn) ? locale : item.quoteTa ? "ta" : "en";
  const text = lang === "ta" ? item.quoteTa : item.quoteEn;
  return (
    <figure className="flex h-full flex-col rounded-xl bg-primary-soft p-6">
      <Quote className="size-8 shrink-0 text-primary" aria-hidden="true" />
      <blockquote lang={lang} className={cn("mt-3 whitespace-pre-line break-words text-lg", short && "line-clamp-6")}>
        {text}
      </blockquote>
      <figcaption className="mt-auto pt-4">
        <span className="block break-words font-semibold text-primary">— {item.name ?? t("nameWithheld")}</span>
        <span className="block text-sm text-muted-foreground">{t(`person.${item.person}`)}</span>
      </figcaption>
    </figure>
  );
}
