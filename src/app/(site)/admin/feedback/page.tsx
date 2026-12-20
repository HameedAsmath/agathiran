import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireStaff, can } from "@/lib/auth/session";
import { FeedbackManager } from "@/components/admin/feedback-manager";
import { Pager } from "@/components/feedback/pager";
import { getFeedback, pageNumber } from "@/lib/data/feedback";

const PAGE = 12;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.nav");
  return { title: t("feedback"), robots: { index: false } };
}

export default async function FeedbackAdminPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const user = await requireStaff("/admin/feedback");
  if (!can(user, "feedback.manage")) redirect("/admin");
  const page = pageNumber((await searchParams).page);
  const [t, { items, total }] = await Promise.all([getTranslations(), getFeedback({ page, size: PAGE, all: true })]);
  if (page > 1 && items.length === 0) redirect("/admin/feedback");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">{t("admin.nav.feedback")}</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">{t("feedback.adminLead")}</p>
      </div>
      <FeedbackManager items={items} />
      <Pager page={page} pages={Math.ceil(total / PAGE)} base="/admin/feedback" />
    </div>
  );
}
