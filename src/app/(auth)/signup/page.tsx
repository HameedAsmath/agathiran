import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { SignupForm } from "@/components/auth/signup-form";
import { FormAlert } from "@/components/auth/auth-card";
import { safeNextPath } from "@/lib/validation/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("signup") };
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const t = await getTranslations("auth");
  const sp = await searchParams;
  const next = sp.next ? safeNextPath(sp.next, "") || undefined : undefined;
  const fromRequest = next?.startsWith("/opportunities/");

  return (
    <AuthCard
      title={t("signupTitle")}
      lead={t("signupLead")}
      footer={
        <p>
          {t("haveAccount")}{" "}
          <Link
            href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
            className="font-semibold text-primary underline underline-offset-4"
          >
            {t("loginInstead")}
          </Link>
        </p>
      }
    >
      {fromRequest ? (
        <FormAlert tone="info">{t("signupFromRequest")}</FormAlert>
      ) : null}
      <SignupForm voice={sp.voice === "1"} next={next} />
    </AuthCard>
  );
}
