import { getTranslations } from "next-intl/server";

/**
 * Shown while a page loads. Announced politely to screen readers; the shimmer is
 * decorative and stops when the person prefers reduced motion.
 */
export async function PageLoading({ className = "" }: { className?: string }) {
  const t = await getTranslations("common");
  return (
    <div role="status" aria-live="polite" className={`space-y-4 py-2 ${className}`}>
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        <div className="h-9 w-2/3 max-w-sm rounded-lg bg-secondary" />
        <div className="h-5 w-full max-w-xl rounded bg-secondary" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="h-28 rounded-xl bg-secondary" />
          <div className="h-28 rounded-xl bg-secondary" />
        </div>
        <div className="h-40 rounded-xl bg-secondary" />
      </div>
    </div>
  );
}
