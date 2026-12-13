"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AlertOctagon, AlertTriangle, Check, Info } from "lucide-react";
import { resolveAlertAction } from "@/app/(site)/admin/requests/allocation-actions";
import { Button } from "@/components/ui/button";
import { useAdminAction } from "./use-sensitive-action";

export type AlertItem = { id: string; kind: string; severity: "info" | "warning" | "urgent"; title: string; body: string | null; requestId: string | null; userId: string | null };

const STYLE = {
  urgent: { cls: "border-destructive/60 bg-destructive/10", Icon: AlertOctagon, iconCls: "text-destructive" },
  warning: { cls: "border-warning/60 bg-warning/10", Icon: AlertTriangle, iconCls: "text-warning" },
  info: { cls: "border-info/40 bg-info/10", Icon: Info, iconCls: "text-info" },
} as const;

/** Admin alerts: severity shown by icon + label + colour (never colour alone). */
export function AlertsList({ alerts }: { alerts: AlertItem[] }) {
  const t = useTranslations("alerts");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  if (alerts.length === 0) return <p className="text-muted-foreground">{t("none")}</p>;
  return (
    <ul className="space-y-2">
      {alerts.map((a) => {
        const s = STYLE[a.severity];
        const href = a.requestId
          ? ["request_needs_volunteers", "late_withdrawal", "withdrawal_request", "awaiting_completion"].includes(a.kind)
            ? `/admin/requests/${a.requestId}/allocate`
            : `/admin/requests/${a.requestId}`
          : a.kind === "pending_approvals"
            ? "/admin/users?status=pending"
            : null;
        return (
          <li key={a.id} className={`flex flex-wrap items-start gap-3 rounded-xl border p-3 ${s.cls}`}>
            <s.Icon className={`mt-0.5 size-5 shrink-0 ${s.iconCls}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                <span className="sr-only">{t(`severity.${a.severity}`)}: </span>
                {href ? (
                  <Link href={href} className="underline-offset-4 hover:underline">
                    {a.title}
                  </Link>
                ) : (
                  a.title
                )}
              </p>
              {a.body ? <p className="text-sm">{a.body}</p> : null}
            </div>
            <Button
              variant="ghost"
              size="sm"
              loading={pending}
              aria-label={t("resolveNamed", { title: a.title })}
              onClick={async () => {
                const res = await run(() => resolveAlertAction(a.id), t("resolved"));
                if (res?.ok) router.refresh();
              }}
            >
              <Check aria-hidden="true" /> {t("resolve")}
            </Button>
          </li>
        );
      })}
      {dialog}
    </ul>
  );
}
