"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BellRing, CheckCheck } from "lucide-react";
import { markNotificationsReadAction } from "@/app/(site)/notifications/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type NotificationView = { id: string; title: string; body: string; href: string; when: string; unread: boolean };

export function NotificationList({ items }: { items: NotificationView[] }) {
  const t = useTranslations("notifCentre");
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const unread = items.filter((i) => i.unread).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status">{t("unreadCount", { count: unread })}</p>
        {unread ? (
          <Button
            variant="outline"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              await markNotificationsReadAction(null);
              setBusy(false);
              router.refresh();
            }}
          >
            <CheckCheck aria-hidden="true" /> {t("markAll")}
          </Button>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                href={n.href}
                onClick={() => {
                  if (n.unread) void markNotificationsReadAction([n.id]);
                }}
                className={cn("flex gap-3 rounded-xl border p-4 transition-colors hover:bg-secondary", n.unread ? "border-primary/40 bg-primary-soft" : "bg-card")}
              >
                <BellRing className={cn("mt-1 size-5 shrink-0", n.unread ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {n.unread ? <span className="sr-only">{t("unreadLabel")}: </span> : null}
                    {n.title}
                  </span>
                  {n.body ? <span className="block text-muted-foreground">{n.body}</span> : null}
                  <span className="mt-1 block text-sm text-muted-foreground">{n.when}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
