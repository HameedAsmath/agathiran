"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Bell } from "lucide-react";
import { subscribeToChanges } from "@/lib/supabase/realtime";
import { unreadCountAction } from "@/app/(site)/notifications/actions";

/** Bell with unread count; updates live via Supabase Realtime (RLS limits it to the user's rows). */
export function NotificationBell({ userId, initial }: { userId: string; initial: number }) {
  const t = useTranslations("notifCentre");
  const [count, setCount] = React.useState(initial);

  React.useEffect(() => {
    const unsubscribe = subscribeToChanges(`notif-${userId}`, { event: "*", table: "notifications", filter: `user_id=eq.${userId}` }, () => {
      void unreadCountAction().then(setCount).catch(() => undefined);
    });
    // Catch up after the phone wakes (sockets pause in the background).
    const onVisible = () => {
      if (document.visibilityState === "visible") void unreadCountAction().then(setCount).catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      unsubscribe();
    };
  }, [userId]);

  const label = count ? t("bellUnread", { count }) : t("bell");
  return (
    <Link href="/notifications" aria-label={label} className="relative inline-flex size-11 items-center justify-center rounded-lg hover:bg-secondary">
      <Bell className="size-5" aria-hidden="true" />
      {count ? (
        <span aria-hidden="true" className="absolute right-1 top-1 min-w-5 rounded-full bg-accent px-1 text-center text-xs font-bold leading-5 text-accent-foreground">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
