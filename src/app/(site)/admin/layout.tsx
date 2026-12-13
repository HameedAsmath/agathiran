import { requireStaff, can } from "@/lib/auth/session";
import { AdminMobileNav, AdminSidebar, type AdminNavItem } from "@/components/admin/admin-nav";

/** Admin shell. Every admin page ALSO checks its own permission on the server. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff("/admin");

  const items: AdminNavItem[] = [
    { href: "/admin", key: "overview", icon: "overview" },
    ...(can(user, "requests.view_all") || can(user, "requests.create") ? [{ href: "/admin/requests", key: "requests", icon: "requests" as const }] : []),
    ...(can(user, "messages.send") ? [{ href: "/messages?inbox=support", key: "inbox", icon: "inbox" as const }] : []),
    ...(can(user, "messages.bulk") ? [{ href: "/admin/announcements", key: "announcements", icon: "announcements" as const }] : []),
    ...(can(user, "users.view") || can(user, "volunteers.view") ? [{ href: "/admin/users", key: "users", icon: "users" as const }] : []),
    ...(user.isSuperAdmin ? [{ href: "/admin/users?staff=1", key: "admins", icon: "admins" as const }] : []),
    ...(can(user, "documents.verify") ? [{ href: "/admin/verification", key: "verification", icon: "verification" as const }] : []),
    ...(user.isSuperAdmin ? [{ href: "/admin/roles", key: "roles", icon: "roles" as const }] : []),
    ...(can(user, "tags.manage") ? [{ href: "/admin/tags", key: "tags", icon: "tags" as const }] : []),
    ...(can(user, "locations.manage") ? [{ href: "/admin/locations", key: "locations", icon: "locations" as const }] : []),
    ...(can(user, "categories.manage") ? [{ href: "/admin/categories", key: "categories", icon: "categories" as const }] : []),
  ];

  return (
    <div className="container-page grid gap-6 py-6 lg:grid-cols-[15rem_1fr] lg:py-10">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <AdminSidebar items={items} />
        <AdminMobileNav items={items} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
