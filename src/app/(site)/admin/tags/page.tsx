import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { TagManager } from "@/components/admin/tag-manager";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.nav");
  return { title: t("tags"), robots: { index: false } };
}

export default async function TagsPage() {
  const user = await requireStaff("/admin/tags");
  if (!can(user, "tags.manage")) redirect("/admin");
  const t = await getTranslations("admin");
  const supabase = await createClient();
  const { data } = await supabase.from("tag_usage").select("id, name, color, description, user_count").order("name");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">{t("nav.tags")}</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">{t("tagsLead")}</p>
      </div>
      <TagManager
        tags={(data ?? []).map((r) => ({
          id: r.id ?? "",
          name: r.name ?? "",
          color: r.color ?? "teal",
          description: r.description,
          user_count: r.user_count ?? 0,
        }))}
      />
    </div>
  );
}
