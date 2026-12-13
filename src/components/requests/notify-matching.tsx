"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { notifyMatchingAction } from "@/app/(site)/admin/announcements/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { useAdminAction } from "@/components/admin/use-sensitive-action";

/** Preview, then notify volunteers whose places, skills and languages match (each person at most once). */
export function NotifyMatching({ requestId }: { requestId: string }) {
  const t = useTranslations("announce");
  const tc = useTranslations("common");
  const { run, pending, dialog } = useAdminAction();
  const [preview, setPreview] = React.useState<{ total: number; sample?: string[] } | null>(null);

  return (
    <>
      <Button
        variant="outline"
        loading={pending && !preview}
        onClick={async () => {
          const res = await run(() => notifyMatchingAction(requestId, true));
          if (res?.ok && res.data) setPreview(res.data);
        }}
      >
        <BellRing aria-hidden="true" /> {t("notifyMatching")}
      </Button>
      <Dialog open={preview !== null} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent closeLabel={tc("close")}>
          <DialogTitle>{t("notifyTitle")}</DialogTitle>
          <DialogDescription>{t("notifyBody")}</DialogDescription>
          <p className="mt-3 font-semibold">{t("recipients", { count: preview?.total ?? 0 })}</p>
          {preview?.sample?.length ? <p className="text-sm text-muted-foreground">{preview.sample.join(", ")}…</p> : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPreview(null)}>
              {tc("cancel")}
            </Button>
            <Button
              disabled={!preview?.total}
              loading={pending}
              onClick={async () => {
                const res = await run(() => notifyMatchingAction(requestId, false));
                if (res?.ok) {
                  toast.success(t("notified", { count: res.data?.sent ?? 0 }));
                  setPreview(null);
                }
              }}
            >
              {t("sendNow", { count: preview?.total ?? 0 })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {dialog}
    </>
  );
}
