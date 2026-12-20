"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { logoutAction } from "@/app/(auth)/actions";

/** Log out of this device, then go to the home page. Shared by the desktop and phone menus. */
export function useLogout() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  const logout = (onDone?: () => void) =>
    startTransition(async () => {
      const res = await logoutAction();
      onDone?.();
      toast.success(t("loggedOut"));
      router.replace(res.ok && res.redirectTo ? res.redirectTo : "/");
      router.refresh();
    });

  return { logout, pending };
}
