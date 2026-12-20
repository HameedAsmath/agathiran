"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LogOut, Menu, MessageCircle, Settings, ShieldCheck, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DisplaySettingsMenu } from "./preferences-menu";
import { useLogout } from "./use-logout";
import { RoleBadges, type RoleInfo } from "@/components/admin/role-badge";

export function MobileNav({
  links,
  signedIn,
  isStaff,
  comfort,
  roles = [],
}: {
  links: { href: string; label: string }[];
  signedIn: boolean;
  isStaff: boolean;
  comfort: boolean;
  roles?: RoleInfo[];
}) {
  const t = useTranslations();
  const [open, setOpen] = React.useState(false);
  const close = () => setOpen(false);
  const item = "h-auto min-h-12 gap-1.5 whitespace-normal px-1.5 py-2 text-center text-[0.9375rem] leading-snug";
  const { logout, pending } = useLogout();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="xl:hidden" aria-label={t("common.openMenu")}>
          <Menu aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" closeLabel={t("common.closeMenu")}>
        <SheetTitle>{t("meta.trustName")}</SheetTitle>
        {signedIn && roles.length ? <RoleBadges roles={roles} size="sm" /> : null}
        <SheetDescription className="sr-only">{t("nav.mainNavigation")}</SheetDescription>
        {/* Your own items come first, so "Log out" is in view without scrolling, in both
            languages. The round profile button is hidden on phones, so its items live here. */}
        {signedIn ? (
          <div className="flex flex-col gap-2 border-b pb-4">
            <Button asChild size="lg">
              <Link href="/dashboard" onClick={close}>
                {t("nav.dashboard")}
              </Link>
            </Button>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(8.25rem,1fr))] gap-2">
              <Button asChild variant="outline" className={item}>
                <Link href="/messages" onClick={close}>
                  <MessageCircle aria-hidden="true" /> {t("nav.messages")}
                </Link>
              </Button>
              {isStaff ? (
                <Button asChild variant="outline" className={item}>
                  <Link href="/admin" onClick={close}>
                    <ShieldCheck aria-hidden="true" /> {t("nav.admin")}
                  </Link>
                </Button>
              ) : null}
              <Button asChild variant="outline" className={item}>
                <Link href="/profile" onClick={close}>
                  <UserRound aria-hidden="true" /> {t("nav.profile")}
                </Link>
              </Button>
              <Button asChild variant="outline" className={item}>
                <Link href="/settings" onClick={close}>
                  <Settings aria-hidden="true" /> {t("nav.settings")}
                </Link>
              </Button>
              <Button
                variant="outline"
                className={cn(item, isStaff && "col-span-full")}
                loading={pending}
                onClick={() => logout(close)}
              >
                <LogOut aria-hidden="true" /> {t("nav.logout")}
              </Button>
            </div>
          </div>
        ) : null}
        <nav aria-label={t("nav.mainNavigation")}>
          <ul className="flex flex-col gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={close}
                  className="flex min-h-12 items-center rounded-lg px-3 text-lg font-medium hover:bg-secondary"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-3 border-t pt-4">
          <DisplaySettingsMenu comfort={comfort} />
          <span className="font-medium">{t("prefs.displaySettings")}</span>
        </div>
        {signedIn ? null : (
          <div className="mt-auto flex flex-col gap-2 border-t pt-4">
            <Button asChild size="lg">
              <Link href="/signup" onClick={close}>
                {t("nav.signup")}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/login" onClick={close}>
                {t("nav.login")}
              </Link>
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
