"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions/result";

/**
 * Runs an admin Server Action with consistent feedback (success toast, friendly error).
 * Admin actions no longer ask for the password again (decision Dec 2026), so `dialog`
 * is always empty; it is kept so existing screens don't need changing.
 */
export function useAdminAction() {
  const t = useTranslations();
  const [pending, setPending] = React.useState(false);

  const run = React.useCallback(
    async <T,>(action: () => Promise<ActionResult<T>>, successMessage?: string): Promise<ActionResult<T> | null> => {
      setPending(true);
      try {
        const res = await action();
        if (res.ok) {
          if (successMessage) toast.success(successMessage);
        } else {
          toast.error(t(`errors.${res.error}`));
        }
        return res;
      } catch {
        toast.error(t("errors.network"));
        return null;
      } finally {
        setPending(false);
      }
    },
    [t],
  );

  return { run, pending, dialog: null as React.ReactNode };
}
