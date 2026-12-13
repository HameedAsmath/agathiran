import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { CategoryManager } from "@/components/admin/category-manager";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.nav");
  return { title: t("categories"), robots: { index: false } };
}

export default async function CategoriesPage() {
  const user = await requireStaff("/admin/categories");
  if (!can(user, "categories.manage")) redirect("/admin");
  const [t, locale] = await Promise.all([getTranslations("categoryAdmin"), getLocale()]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("assistance_categories")
    .select("id, key, name_en, name_ta, description_en, description_ta, form_fields, default_bring_en, default_bring_ta, sort_order, is_active")
    .order("sort_order");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">{t("lead")}</p>
      </div>
      <CategoryManager
        locale={locale}
        categories={(data ?? []).map((c) => ({
          ...c,
          description_en: c.description_en ?? "",
          description_ta: c.description_ta ?? "",
          default_bring_en: c.default_bring_en ?? "",
          default_bring_ta: c.default_bring_ta ?? "",
        }))}
      />
    </div>
  );
}
