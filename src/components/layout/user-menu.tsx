"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LayoutDashboard, LogOut, MessageCircle, Settings, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { logoutAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { RoleBadges, type RoleInfo } from "@/components/admin/role-badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu({ name, isStaff, roles = [] }: { name: string; isStaff: boolean; roles?: RoleInfo[] }) {
  const t = useTranslations();
  const router = useRouter();
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  async function onLogout() {
    const res = await logoutAction();
    toast.success(t("auth.loggedOut"));
    router.replace(res.ok && res.redirectTo ? res.redirectTo : "/");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="hidden rounded-full sm:inline-flex" aria-label={`${t("nav.profile")}: ${name}`}>
          <span className="flex size-9 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground">
            {initial}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="space-y-1.5">
          <span className="block truncate">{name}</span>
          {roles.length ? <RoleBadges roles={roles} size="sm" /> : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/dashboard">
            <LayoutDashboard aria-hidden="true" /> {t("nav.dashboard")}
          </Link>
        </DropdownMenuItem>
        {isStaff ? (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <ShieldCheck aria-hidden="true" /> {t("nav.admin")}
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem asChild>
          <Link href="/messages">
            <MessageCircle aria-hidden="true" /> {t("nav.messages")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserRound aria-hidden="true" /> {t("nav.profile")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings aria-hidden="true" /> {t("nav.settings")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onLogout}>
          <LogOut aria-hidden="true" /> {t("nav.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
