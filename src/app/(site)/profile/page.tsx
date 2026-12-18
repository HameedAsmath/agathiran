import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/session";
import { getReferenceData } from "@/lib/data/reference";
import { getMyVolunteerData } from "@/lib/data/volunteer";
import { getAvatarUrl } from "@/lib/data/avatar";
import { OnboardingWizard } from "@/components/volunteer/onboarding-wizard";
import { BackButton } from "@/components/layout/back-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("profile");
  return { title: t("title") };
}

/** Edit the volunteer profile — same steps as onboarding, all freely navigable. */
export default async function ProfilePage() {
  const user = await requireUser("/profile");
  if (!user.onboardingDone) redirect("/onboarding");
  const [t, locale, reference, mine] = await Promise.all([
    getTranslations("profile"),
    getLocale(),
    getReferenceData(),
    getMyVolunteerData(user.id),
  ]);
  const avatarUrl = await getAvatarUrl(mine.avatarPath);

  return (
    <div className="container-page max-w-3xl space-y-6 py-8 sm:py-12">
      <BackButton fallback={user.isStaff ? "/admin" : "/dashboard"} className="-mb-2" />
      <div>
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("title")}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{t("lead")}</p>
      </div>
      <OnboardingWizard
        mode="edit"
        initial={mine.profile}
        reference={reference}
        locale={locale}
        uploads={{ userId: user.id, avatarUrl, verificationStatus: mine.verificationStatus, documents: mine.documents }}
      />
    </div>
  );
}
