import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  AdminMobileNav,
  AdminSidebar,
  type AdminNavItem,
} from "@/components/admin/admin-nav";
import { AdminBack } from "@/components/admin/admin-back";
import { getTranslations } from "next-intl/server";
import { getNewOfferCounts } from "@/lib/data/offers";

/** Admin shell. Every admin page ALSO checks its own permission on the server. */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireStaff("/admin");

  // Open flags count for the badge (RLS limits this to people allowed to see flags).
  const openFlags = can(user, "flags.view")
    ? ((
        await (
          await createClient()
        )
          .from("suspicious_user_flags")
          .select("id", { count: "exact", head: true })
          .in("status", ["open", "under_review"])
      ).count ?? 0)
    : 0;

  // New volunteer offers across the requests this person manages.
  const newOffers = can(user, "allocations.manage")
    ? [...(await getNewOfferCounts()).values()].reduce((a, b) => a + b, 0)
    : 0;
  const t = await getTranslations("requestAdmin");

  const items: AdminNavItem[] = [
    { href: "/admin", key: "overview", icon: "overview" },
    ...(can(user, "analytics.view")
      ? [
          {
            href: "/admin/analytics",
            key: "analytics",
            icon: "analytics" as const,
          },
        ]
      : []),
    ...(can(user, "analytics.view")
      ? [
          {
            href: "/admin/engagement",
            key: "engagement",
            icon: "engagement" as const,
          },
        ]
      : []),
    ...(can(user, "requests.view_all") || can(user, "requests.create")
      ? [
          {
            href: "/admin/requests",
            key: "requests",
            icon: "requests" as const,
            badge: newOffers || undefined,
            badgeLabel: t("newOffersLabel"),
          },
        ]
      : []),
    ...(can(user, "messages.send")
      ? [
          {
            href: "/messages?inbox=support",
            key: "inbox",
            icon: "inbox" as const,
          },
        ]
      : []),
    ...(can(user, "messages.bulk")
      ? [
          {
            href: "/admin/announcements",
            key: "announcements",
            icon: "announcements" as const,
          },
        ]
      : []),
    ...(can(user, "feedback.manage")
      ? [
          {
            href: "/admin/feedback",
            key: "feedback",
            icon: "feedback" as const,
          },
        ]
      : []),
    ...(can(user, "users.view") || can(user, "volunteers.view")
      ? [{ href: "/admin/users", key: "users", icon: "users" as const }]
      : []),
    ...(user.isSuperAdmin
      ? [
          {
            href: "/admin/users?staff=1",
            key: "admins",
            icon: "admins" as const,
          },
        ]
      : []),
    ...(can(user, "flags.view")
      ? [
          {
            href: "/admin/flags",
            key: "flags",
            icon: "flags" as const,
            badge: openFlags || undefined,
          },
        ]
      : []),
    ...(can(user, "documents.verify")
      ? [
          {
            href: "/admin/verification",
            key: "verification",
            icon: "verification" as const,
          },
        ]
      : []),
    ...(user.isSuperAdmin
      ? [{ href: "/admin/roles", key: "roles", icon: "roles" as const }]
      : []),
    ...(can(user, "tags.manage")
      ? [{ href: "/admin/tags", key: "tags", icon: "tags" as const }]
      : []),
    ...(can(user, "locations.manage")
      ? [
          {
            href: "/admin/locations",
            key: "locations",
            icon: "locations" as const,
          },
        ]
      : []),
    ...(can(user, "categories.manage")
      ? [
          {
            href: "/admin/categories",
            key: "categories",
            icon: "categories" as const,
          },
        ]
      : []),
    ...(can(user, "settings.manage")
      ? [
          {
            href: "/admin/settings",
            key: "settings",
            icon: "settings" as const,
          },
        ]
      : []),
  ];

  return (
    <div className="container-page grid gap-6 py-6 lg:grid-cols-[15rem_1fr] lg:py-10">
      {/* Sticky on large screens, with its own scrollbar when the links are taller than the window. */}
      <aside className="lg:sticky lg:top-24 lg:-m-1 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:p-1 lg:pr-2">
        <AdminSidebar items={items} />
        <AdminMobileNav items={items} />
      </aside>
      <div className="min-w-0">
        <AdminBack />
        {children}
      </div>
    </div>
  );
}
