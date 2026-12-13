"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { exportEngagementAction, refreshEngagementAction } from "@/app/(site)/admin/engagement/actions";
import { useAdminAction } from "@/components/admin/use-sensitive-action";
import { Button } from "@/components/ui/button";

/** Export (password re-check, audited) and "recalculate now" for the engagement report. */
export function EngagementTools({
  params,
  canExport,
  canRecalculate,
}: {
  params: Record<string, string | string[]>;
  canExport: boolean;
  canRecalculate: boolean;
}) {
  const t = useTranslations("engagement");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();

  async function download() {
    const res = await run(() => exportEngagementAction(params));
    if (!res?.ok || !res.data) return;
    const url = URL.createObjectURL(new Blob([res.data.csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = res.data.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(t("exported", { count: res.data.rows }));
  }

  async function recalc() {
    const res = await run(() => refreshEngagementAction());
    if (res?.ok) {
      toast.success(t("recalculated", { count: res.data?.changed ?? 0 }));
      router.refresh();
    }
  }

  if (!canExport && !canRecalculate) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {canExport ? (
        <Button variant="outline" onClick={download} loading={pending}>
          <Download aria-hidden="true" /> {t("export")}
        </Button>
      ) : null}
      {canRecalculate ? (
        <Button variant="ghost" onClick={recalc} disabled={pending}>
          <RefreshCw aria-hidden="true" /> {t("recalculate")}
        </Button>
      ) : null}
      {dialog}
    </div>
  );
}
