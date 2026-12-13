"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { reauthenticateAction } from "@/app/actions/reauth";
import type { ActionResult } from "@/lib/actions/result";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/auth/password-input";
import { FormAlert } from "@/components/auth/auth-card";

/**
 * Runs an admin Server Action with consistent feedback. If the server answers
 * `reauthRequired`, asks for the password, then retries the same action once.
 */
export function useAdminAction() {
  const t = useTranslations();
  const [pending, setPending] = React.useState(false);
  // The action to re-run after the password is confirmed.
  type Pending = {
    action: () => Promise<ActionResult<unknown>>;
    message?: string;
    resolve: (r: ActionResult<unknown> | null) => void;
  };
  const [retry, setRetry] = React.useState<Pending | null>(null);
  const [password, setPassword] = React.useState("");
  const [reauthError, setReauthError] = React.useState<string | null>(null);
  const [reauthing, setReauthing] = React.useState(false);

  const run = React.useCallback(
    async <T,>(action: () => Promise<ActionResult<T>>, successMessage?: string): Promise<ActionResult<T> | null> => {
      setPending(true);
      try {
        const res = await action();
        if (res.ok) {
          if (successMessage) toast.success(successMessage);
        } else if (res.error === "reauthRequired") {
          // Wait for the password dialog; the caller receives the retried result.
          return await new Promise<ActionResult<T> | null>((resolve) =>
            setRetry({ action, message: successMessage, resolve: resolve as Pending["resolve"] }),
          );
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

  function cancelRetry() {
    retry?.resolve(null);
    setRetry(null);
    setPassword("");
  }

  async function confirmPassword(e: React.FormEvent) {
    e.preventDefault();
    setReauthing(true);
    setReauthError(null);
    const res = await reauthenticateAction(password).catch(() => null);
    setReauthing(false);
    if (!res?.ok) {
      setReauthError(t(`errors.${res?.error ?? "network"}`));
      return;
    }
    const again = retry;
    setRetry(null);
    setPassword("");
    if (again) again.resolve(await run(again.action, again.message));
  }

  const dialog = (
    <Dialog open={retry !== null} onOpenChange={(o) => !o && cancelRetry()}>
      <DialogContent closeLabel={t("common.close")}>
        <form onSubmit={confirmPassword}>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="size-6 text-primary" aria-hidden="true" /> {t("admin.reauthTitle")}
          </DialogTitle>
          <DialogDescription>{t("auth.reauthRequired")}</DialogDescription>
          <div className="mt-4 space-y-3">
            {reauthError ? <FormAlert>{reauthError}</FormAlert> : null}
            <FormField id="reauth-password" label={t("auth.password")} required>
              {(a) => (
                <PasswordInput {...a} autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
              )}
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={cancelRetry}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={reauthing}>
              {t("admin.confirmContinue")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );

  return { run, pending, dialog };
}
