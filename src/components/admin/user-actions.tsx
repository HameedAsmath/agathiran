"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Archive, Ban, CheckCircle2, RotateCcw } from "lucide-react";
import { approveVolunteerAction, setAccountStatusAction } from "@/app/(site)/admin/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/native-select";
import { useAdminAction } from "./use-sensitive-action";

export function ApproveButton({ userId, name, size = "sm" }: { userId: string; name: string; size?: "sm" | "default" }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  return (
    <>
      <Button
        size={size}
        loading={pending}
        aria-label={t("approveNamed", { name })}
        onClick={async () => {
          const res = await run(() => approveVolunteerAction(userId), t("approved", { name }));
          if (res?.ok) router.refresh();
        }}
      >
        <CheckCircle2 aria-hidden="true" /> {t("approve")}
      </Button>
      {dialog}
    </>
  );
}

type Counts = { interests: number; allocations: number; comments: number; messages: number; requests?: number };

/** Disable / archive / restore with a reason and (for archive) an impact summary. */
export function StatusActions({
  userId,
  name,
  status,
  canManage,
  canArchive,
  counts,
}: {
  userId: string;
  name: string;
  status: "pending" | "active" | "disabled" | "archived";
  canManage: boolean;
  canArchive: boolean;
  counts: Counts;
}) {
  const t = useTranslations();
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const [target, setTarget] = React.useState<null | "active" | "disabled" | "archived">(null);
  const [reason, setReason] = React.useState("");

  async function confirm() {
    if (!target) return;
    const res = await run(
      () => setAccountStatusAction({ userId, status: target, reason }),
      t(`admin.statusChanged.${target}`, { name }),
    );
    if (res?.ok) {
      setTarget(null);
      setReason("");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canManage && status === "active" ? (
        <Button variant="outline" onClick={() => setTarget("disabled")}>
          <Ban aria-hidden="true" /> {t("admin.disable")}
        </Button>
      ) : null}
      {canManage && (status === "disabled" || status === "archived") ? (
        <Button variant="outline" onClick={() => setTarget("active")}>
          <RotateCcw aria-hidden="true" /> {t("admin.restore")}
        </Button>
      ) : null}
      {canArchive && status !== "archived" ? (
        <Button variant="outline" onClick={() => setTarget("archived")}>
          <Archive aria-hidden="true" /> {t("admin.archive")}
        </Button>
      ) : null}

      <Dialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent closeLabel={t("common.close")}>
          <DialogTitle>{target ? t(`admin.confirmStatus.${target}`, { name }) : ""}</DialogTitle>
          <DialogDescription>{target ? t(`admin.statusExplain.${target}`) : ""}</DialogDescription>
          {target === "archived" ? (
            <div className="mt-4 rounded-xl bg-secondary p-4">
              <p className="font-semibold">{t("admin.archiveKeeps")}</p>
              <ul className="mt-2 grid grid-cols-2 gap-1 text-sm">
                <li>{t("admin.count.interests", { count: counts.interests })}</li>
                <li>{t("admin.count.allocations", { count: counts.allocations })}</li>
                <li>{t("admin.count.comments", { count: counts.comments })}</li>
                <li>{t("admin.count.messages", { count: counts.messages })}</li>
                {counts.requests ? <li>{t("admin.count.requests", { count: counts.requests })}</li> : null}
              </ul>
            </div>
          ) : null}
          <div className="mt-4">
            <FormField id="status-reason" label={t("admin.reason")} optionalLabel={t("common.optional")}>
              {(a) => <Textarea {...a} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button variant={target === "active" ? "default" : "destructive"} loading={pending} onClick={confirm}>
              {t("admin.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {dialog}
    </div>
  );
}
