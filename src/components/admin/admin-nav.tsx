"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { pickActiveHref } from "@/lib/nav/active";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  ClipboardList,
  Flag,
  Gauge,
  Inbox,
  Settings2,
  Megaphone,
  MessageSquareQuote,
  FileCheck2,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  MapPin,
  Menu,
  Tags,
  Users,
  UserCog,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type AdminNavItem = {
  href: string;
  key: string;
  icon: keyof typeof ICONS;
  badge?: number;
  badgeLabel?: string;
};

const ICONS = {
  analytics: BarChart3,
  engagement: Gauge,
  flags: Flag,
  settings: Settings2,
  inbox: Inbox,
  announcements: Megaphone,
  feedback: MessageSquareQuote,
  requests: ClipboardList,
  categories: LayoutGrid,
  overview: LayoutDashboard,
  users: Users,
  admins: UserCog,
  verification: FileCheck2,
  roles: KeyRound,
  tags: Tags,
  locations: MapPin,
};

function NavList({
  items,
  onNavigate,
}: {
  items: AdminNavItem[];
  onNavigate?: () => void;
}) {
  const t = useTranslations("admin.nav");
  const pathname = usePathname();
  const search = useSearchParams();
  // Exactly one link is current: the most specific match of path + its "?" settings.
  const activeHref = pickActiveHref(
    items.map((i) => ({ href: i.href, exact: i.href === "/admin" })),
    pathname,
    search,
  );
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = item.href === activeHref;
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium",
                active
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-secondary",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              <span className="flex-1">{t(item.key)}</span>
              {item.badge ? (
                <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
                  {item.badge}
                  {item.badgeLabel ? (
                    <span className="sr-only"> {item.badgeLabel}</span>
                  ) : null}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AdminSidebar({ items }: { items: AdminNavItem[] }) {
  const t = useTranslations("admin");
  return (
    <nav aria-label={t("navLabel")} className="hidden lg:block">
      <NavList items={items} />
    </nav>
  );
}

export function AdminMobileNav({ items }: { items: AdminNavItem[] }) {
  const t = useTranslations();
  const [open, setOpen] = React.useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="lg:hidden">
          <Menu aria-hidden="true" /> {t("admin.navLabel")}
        </Button>
      </SheetTrigger>
      <SheetContent side="left" closeLabel={t("common.closeMenu")}>
        <SheetTitle>{t("admin.navLabel")}</SheetTitle>
        <SheetDescription className="sr-only">
          {t("admin.navLabel")}
        </SheetDescription>
        <nav aria-label={t("admin.navLabel")}>
          <NavList items={items} onNavigate={() => setOpen(false)} />
        </nav>
      </SheetContent>
    </Sheet>
  );
}
