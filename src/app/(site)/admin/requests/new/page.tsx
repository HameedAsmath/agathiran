import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireStaff, can } from "@/lib/auth/session";
import { getReferenceData } from "@/lib/data/reference";
import { emptyRequest, getEditorCategories } from "@/lib/data/requests";
import { RequestEditor } from "@/components/requests/request-editor";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("requestForm");
  return { title: t("newTitle"), robots: { index: false } };
}

export default async function NewRequestPage() {
  const user = await requireStaff("/admin/requests/new");
  if (!can(user, "requests.create")) redirect("/admin/requests");
  const [t, locale, reference, categories] = await Promise.all([getTranslations("requestForm"), getLocale(), getReferenceData(), getEditorCategories()]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">{t("newTitle")}</h1>
        <p className="mt-1 text-muted-foreground">{t("newLead")}</p>
      </div>
      <RequestEditor
        initial={emptyRequest}
        categories={categories}
        districts={reference.districts}
        locations={reference.locations}
        languages={reference.languages}
        locale={locale}
        canSeePrivate
      />
    </div>
  );
}
