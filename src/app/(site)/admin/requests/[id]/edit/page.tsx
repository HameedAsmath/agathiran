import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireStaff, can } from "@/lib/auth/session";
import { getReferenceData } from "@/lib/data/reference";
import { getEditorCategories, getRequestForEdit } from "@/lib/data/requests";
import { createClient } from "@/lib/supabase/server";
import { RequestEditor } from "@/components/requests/request-editor";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("requestForm");
  return { title: t("editTitle"), robots: { index: false } };
}

export default async function EditRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await requireStaff(`/admin/requests/${id}/edit`);
  const [t, locale, reference, categories, initial] = await Promise.all([
    getTranslations("requestForm"),
    getLocale(),
    getReferenceData(),
    getEditorCategories(),
    getRequestForEdit(id),
  ]);
  if (!initial) notFound();
  const { data: owner } = await (await createClient()).from("requests").select("created_by").eq("id", id).maybeSingle();

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-semibold">{t("editTitle")}</h1>
      <RequestEditor
        initial={initial}
        categories={categories}
        districts={reference.districts}
        locations={reference.locations}
        languages={reference.languages}
        locale={locale}
        canSeePrivate={can(user, "requests.view_private") || owner?.created_by === user.id}
      />
    </div>
  );
}
