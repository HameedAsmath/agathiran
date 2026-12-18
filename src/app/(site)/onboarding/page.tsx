import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/session";
import { getReferenceData } from "@/lib/data/reference";
import { getMyVolunteerData } from "@/lib/data/volunteer";
import { getAvatarUrl } from "@/lib/data/avatar";
import { OnboardingFlow } from "@/components/volunteer/onboarding-flow";
import { safeNextPath } from "@/lib/validation/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("onboarding");
  return { title: t("title") };
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp0 = await searchParams;
  const returnTo = sp0.next ? safeNextPath(sp0.next, "") : "";
  const user = await requireUser(
    returnTo
      ? `/onboarding?next=${encodeURIComponent(returnTo)}`
      : "/onboarding",
  );
  if (user.onboardingDone) redirect(returnTo || "/profile");
  const [t, locale, reference, mine, sp] = await Promise.all([
    getTranslations("onboarding"),
    getLocale(),
    getReferenceData(),
    getMyVolunteerData(user.id),
    searchParams,
  ]);
  const avatarUrl = await getAvatarUrl(mine.avatarPath);

  return (
    <div className="container-page max-w-3xl space-y-6 py-8 sm:py-12">
      <div>
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("title")}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{t("lead")}</p>
      </div>
      <OnboardingFlow
        initial={mine.profile}
        reference={reference}
        locale={locale}
        draftStep={mine.draftStep}
        hasDraft={mine.hasDraft}
        startInVoice={sp.voice === "1"}
        returnTo={returnTo || undefined}
        uploads={{
          userId: user.id,
          avatarUrl,
          verificationStatus: mine.verificationStatus,
          documents: mine.documents,
        }}
      />
    </div>
  );
}
