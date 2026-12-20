"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { logoutAction } from "@/app/(auth)/actions";
import { disconnectPush } from "@/components/pwa/use-push";

/** Log out of this device, then go to the home page. Shared by the desktop and phone menus. */
export function useLogout() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  const logout = (onDone?: () => void) =>
    startTransition(async () => {
      // Otherwise this phone would keep showing the previous person's notifications.
      // Never let a slow connection stop someone from logging out.
      await Promise.race([disconnectPush().catch(() => null), new Promise((r) => setTimeout(r, 4000))]);
      const res = await logoutAction();
      onDone?.();
      toast.success(t("loggedOut"));
      router.replace(res.ok && res.redirectTo ? res.redirectTo : "/");
      router.refresh();
    });

  return { logout, pending };
}
