import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { DocumentReview } from "@/components/admin/user-editors";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.nav");
  return { title: t("verification"), robots: { index: false } };
}

/** Queue of documents waiting for review, grouped by volunteer. */
export default async function VerificationPage() {
  const user = await requireStaff("/admin/verification");
  if (!can(user, "documents.verify")) redirect("/admin");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const { data: docs } = await supabase
    .from("uploaded_documents")
    .select("id, owner_id, original_name, review_status, created_at, mime_type, profiles!uploaded_documents_owner_id_fkey(full_name, email)")
    .eq("review_status", "pending")
    .is("deleted_at", null)
    .in("kind", ["address_proof", "id_proof"])
    .order("created_at", { ascending: true })
    .limit(100);

  const byOwner = new Map<string, { name: string; docs: NonNullable<typeof docs> }>();
  for (const d of docs ?? []) {
    const entry = byOwner.get(d.owner_id) ?? { name: d.profiles?.full_name || d.profiles?.email || "—", docs: [] };
    entry.docs.push(d);
    byOwner.set(d.owner_id, entry);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">{t("nav.verification")}</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">{t("verificationLead")}</p>
      </div>
      {byOwner.size === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">{t("verificationEmpty")}</p>
      ) : (
        <ul className="space-y-4">
          {[...byOwner.entries()].map(([ownerId, entry]) => (
            <li key={ownerId} className="rounded-2xl border bg-card p-5">
              <Link href={`/admin/users/${ownerId}`} className="font-sans text-lg font-semibold underline-offset-4 hover:underline">
                {entry.name}
              </Link>
              <div className="mt-3">
                <DocumentReview documents={entry.docs} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
