"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DisplaySettingsMenu } from "./preferences-menu";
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
        <div className="mt-auto flex flex-col gap-2 border-t pt-4">
          {signedIn ? (
            <>
              <Button asChild size="lg">
                <Link href="/dashboard" onClick={close}>
                  {t("nav.dashboard")}
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/messages" onClick={close}>
                  {t("nav.messages")}
                </Link>
              </Button>
              {isStaff ? (
                <Button asChild size="lg" variant="outline">
                  <Link href="/admin" onClick={close}>
                    {t("nav.admin")}
                  </Link>
                </Button>
              ) : null}
            </>
          ) : (
            <>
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
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
