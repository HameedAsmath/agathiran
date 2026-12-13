import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Lock } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { loadFlags } from "@/lib/data/flags";
import { FlagCard } from "@/components/admin/flags";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("flags");
  return { title: t("title"), robots: { index: false } };
}

const TABS = {
  open: ["open", "under_review"],
  resolved: ["cleared", "confirmed"],
} as const;

export default async function FlagsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff("/admin/flags");
  if (!can(user, "flags.view")) redirect("/admin");
  const [t, locale, sp] = await Promise.all([getTranslations("flags"), getLocale(), searchParams]);
  const tab = sp.tab === "resolved" ? "resolved" : "open";
  const flags = await loadFlags({ statuses: [...TABS[tab]] }, locale);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-1 flex items-start gap-2 text-muted-foreground">
          <Lock className="mt-1 size-4 shrink-0" aria-hidden="true" /> {t("privacyNote")}
        </p>
      </div>
      <nav aria-label={t("tabsLabel")}>
        <ul className="flex gap-2">
          {(["open", "resolved"] as const).map((k) => (
            <li key={k}>
              <Link
                href={k === "open" ? "/admin/flags" : "/admin/flags?tab=resolved"}
                aria-current={tab === k ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 font-medium",
                  tab === k ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary",
                )}
              >
                {t(`tab.${k}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {flags.length === 0 ? (
        <p className="rounded-xl border bg-card p-4 text-muted-foreground">{t(tab === "open" ? "emptyOpen" : "emptyResolved")}</p>
      ) : (
        <ul className="space-y-3">
          {flags.map((f) => (
            <li key={f.id}>
              <FlagCard flag={f} canManage={can(user, "flags.manage")} showUser />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
