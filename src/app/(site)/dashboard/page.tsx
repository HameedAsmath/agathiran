import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Clock, HeartHandshake, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("dashboard") };
}

/**
 * Phase 1 dashboard: shows real account state from the database.
 * The full volunteer home (opportunities, interests, assignments) is Phase 4/6.
 */
export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const t = await getTranslations();
  const firstName = user.fullName.split(" ")[0] || user.email || "";

  return (
    <div className="container-page max-w-3xl space-y-6 py-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("dashboard.welcome", { name: firstName })}</h1>
        {user.status === "active" ? (
          <Badge>
            <ShieldCheck aria-hidden="true" /> {t("dashboard.statusActive")}
          </Badge>
        ) : (
          <Badge variant="accent">
            <Clock aria-hidden="true" /> {t("dashboard.pendingBadge")}
          </Badge>
        )}
      </div>

      {user.status === "pending" ? (
        <section aria-labelledby="pending-title" className="rounded-xl border bg-card p-6">
          <h2 id="pending-title" className="font-sans text-xl font-semibold">
            {t("dashboard.pendingTitle")}
          </h2>
          <p className="mt-2 text-muted-foreground">{t("dashboard.pendingBody")}</p>
        </section>
      ) : null}

      {!user.onboardingDone ? (
        <section className="rounded-xl border border-accent/50 bg-accent-soft p-6">
          <h2 className="flex items-center gap-2 font-sans text-xl font-semibold">
            <HeartHandshake className="size-6 text-primary" aria-hidden="true" />
            {t("dashboard.completeProfile")}
          </h2>
          <Button asChild className="mt-4">
            <Link href="/onboarding">{t("common.continue")}</Link>
          </Button>
        </section>
      ) : null}

      <p className="text-muted-foreground">{t("dashboard.placeholderLead")}</p>

      {user.isStaff ? (
        <Button asChild variant="outline">
          <Link href="/admin">
            <ShieldCheck aria-hidden="true" /> {t("nav.admin")}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
