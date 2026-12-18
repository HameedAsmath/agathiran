import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { safeNextPath } from "@/lib/validation/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("login") };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const t = await getTranslations("auth");
  const sp = await searchParams;
  const next = sp.next ? safeNextPath(sp.next) : undefined;
  const notice =
    sp.reason === "expired"
      ? t("sessionExpired")
      : sp.reason === "link"
        ? t("callbackError")
        : undefined;

  return (
    <AuthCard
      title={t("loginTitle")}
      lead={t("loginLead")}
      footer={
        <p>
          {t("noAccount")}{" "}
          <Link
            href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"}
            className="font-semibold text-primary underline underline-offset-4"
          >
            {t("createAccount")}
          </Link>
        </p>
      }
    >
      <LoginForm next={next} notice={notice} />
    </AuthCard>
  );
}
