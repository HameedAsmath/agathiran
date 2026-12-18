import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/session";
import { StartConversation } from "@/components/messages/start-conversation";
import { BackButton } from "@/components/layout/back-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("messaging");
  return { title: t("writeToCoordinators") };
}

export default async function NewMessagePage() {
  await requireUser("/messages/new");
  const t = await getTranslations("messaging");
  return (
    <div className="container-page max-w-xl space-y-4 py-8 sm:py-12">
      <BackButton fallback="/messages" />
      <h1 className="text-3xl font-semibold">{t("writeToCoordinators")}</h1>
      <p className="text-muted-foreground">{t("newLead")}</p>
      <StartConversation label={t("start")} askTopic />
    </div>
  );
}
