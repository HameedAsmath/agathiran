import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { RoleEditor } from "@/components/admin/role-editor";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("rolesPageTitle"), robots: { index: false } };
}

export default async function RolesPage() {
  const user = await requireStaff("/admin/roles");
  if (!user.isSuperAdmin) redirect("/admin");
  const [t, locale] = await Promise.all([getTranslations("admin"), getLocale()]);
  const supabase = await createClient();

  const [{ data: roles }, { data: perms }, { data: rolePerms }, { data: members }] = await Promise.all([
    supabase.from("roles").select("id, key, name, name_ta, description, is_system").is("deleted_at", null).order("is_system", { ascending: false }).order("name"),
    supabase.from("permissions").select("key, module, label, description, is_sensitive").order("module").order("key"),
    supabase.from("role_permissions").select("role_id, permission_key"),
    supabase.from("user_roles").select("role_id"),
  ]);

  const rows = (roles ?? []).map(({ name_ta, ...r }) => ({
    ...r,
    name: locale === "ta" && name_ta ? name_ta : r.name,
    members: (members ?? []).filter((m) => m.role_id === r.id).length,
    permissions: (rolePerms ?? []).filter((p) => p.role_id === r.id).map((p) => p.permission_key),
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">{t("rolesPageTitle")}</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">{t("rolesPageLead")}</p>
      </div>
      <RoleEditor roles={rows} permissions={perms ?? []} />
    </div>
  );
}
