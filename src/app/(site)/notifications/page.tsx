import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { renderNotification } from "@/lib/notify/render";
import { timeAgo } from "@/lib/format";
import { NotificationList, type NotificationView } from "@/components/notifications/notification-list";
import { BackButton } from "@/components/layout/back-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notifCentre");
  return { title: t("title") };
}

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const [t, tn, locale] = await Promise.all([getTranslations("notifCentre"), getTranslations("notif"), getLocale()]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, title, body, params, link_path, read_at, created_at, request:requests(title)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(60);

  const items: NotificationView[] = (data ?? []).map((n) => {
    const text = renderNotification(
      { type: n.type, title: n.title, body: n.body, params: n.params as Record<string, unknown>, request_title: n.request?.title },
      (k, v) => tn(k, v),
      (k) => tn.has(k),
    );
    return { id: n.id, ...text, href: n.link_path ?? "/notifications", when: timeAgo(n.created_at, locale), unread: !n.read_at };
  });

  return (
    <div className="container-page max-w-3xl space-y-5 py-8 sm:py-12">
      <BackButton fallback={user.isStaff ? "/admin" : "/dashboard"} />
      <h1 className="text-3xl font-semibold sm:text-4xl">{t("title")}</h1>
      <NotificationList items={items} />
    </div>
  );
}
