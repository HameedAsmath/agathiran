"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CalendarDays, Check, Clock, MapPin, Phone, X, LogOut } from "lucide-react";
import { toast } from "sonner";
import { requestWithdrawalAction, respondAllocationAction } from "@/app/(site)/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/native-select";
import { telLink } from "@/lib/utils";

export type Assignment = {
  id: string;
  status: "proposed" | "accepted" | "withdrawal_requested" | "completed";
  isBackup: boolean;
  title: string;
  slug: string;
  dateLabel: string;
  timeLabel: string | null;
  place: string | null;
  bring: string | null;
  contact: { name: string | null; phone: string | null } | null;
};

export function AssignmentCard({ a }: { a: Assignment }) {
  const t = useTranslations("assignments");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const router = useRouter();
  const [dialog, setDialog] = React.useState<"decline" | "withdraw" | null>(null);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function act(kind: "accept" | "decline" | "withdraw") {
    setBusy(true);
    const res =
      kind === "withdraw"
        ? await requestWithdrawalAction({ allocationId: a.id, reason }).catch(() => null)
        : await respondAllocationAction({ allocationId: a.id, reason }, kind === "accept").catch(() => null);
    setBusy(false);
    if (!res) return toast.error(te("network"));
    if (!res.ok) return toast.error(te(res.error));
    toast.success(t(`done.${kind}`));
    setDialog(null);
    setReason("");
    router.refresh();
  }

  return (
    <article className={`space-y-3 rounded-2xl border p-5 ${a.status === "proposed" ? "border-accent bg-accent-soft" : "bg-card"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={a.status === "proposed" ? "accent" : "default"}>{t(`status.${a.status}`)}</Badge>
        {a.isBackup ? <Badge variant="muted">{t("backup")}</Badge> : null}
      </div>
      <h3 className="font-sans text-lg font-semibold">
        <Link href={`/opportunities/${a.slug}`} className="underline-offset-4 hover:underline">
          {a.title}
        </Link>
      </h3>
      <ul className="space-y-1 text-muted-foreground">
        <li className="flex items-center gap-2">
          <CalendarDays className="size-4" aria-hidden="true" /> {a.dateLabel}
        </li>
        {a.timeLabel ? (
          <li className="flex items-center gap-2">
            <Clock className="size-4" aria-hidden="true" /> {a.timeLabel}
          </li>
        ) : null}
        {a.place ? (
          <li className="flex items-center gap-2">
            <MapPin className="size-4" aria-hidden="true" /> {a.place}
          </li>
        ) : null}
      </ul>
      {a.bring ? <p className="text-sm"><strong>{t("bring")}:</strong> {a.bring}</p> : null}
      {a.status === "accepted" && a.contact?.phone ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary p-3 text-sm">
          <Phone className="size-4" aria-hidden="true" /> {t("contact")}: {a.contact.name}{" "}
          <a href={telLink(a.contact.phone)} className="font-semibold text-primary underline underline-offset-4">
            {a.contact.phone}
          </a>
        </p>
      ) : null}

      {a.status === "proposed" ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button size="lg" className="flex-1" loading={busy} onClick={() => act("accept")}>
            <Check aria-hidden="true" /> {t("accept")}
          </Button>
          <Button size="lg" variant="outline" onClick={() => setDialog("decline")}>
            <X aria-hidden="true" /> {t("decline")}
          </Button>
        </div>
      ) : null}
      {a.status === "accepted" ? (
        <Button variant="ghost" onClick={() => setDialog("withdraw")}>
          <LogOut aria-hidden="true" /> {t("cantCome")}
        </Button>
      ) : null}
      {a.status === "withdrawal_requested" ? <p className="text-sm font-medium">{t("withdrawalPending")}</p> : null}

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent closeLabel={tc("close")}>
          <DialogTitle>{dialog === "decline" ? t("declineTitle") : t("withdrawTitle")}</DialogTitle>
          <DialogDescription>{dialog === "decline" ? t("declineBody") : t("withdrawBody")}</DialogDescription>
          <div className="mt-4">
            <FormField id={`reason-${a.id}`} label={t("reason")} optionalLabel={tc("optional")}>
              {(f) => <Textarea {...f} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              {tc("cancel")}
            </Button>
            <Button variant="destructive" loading={busy} onClick={() => act(dialog === "decline" ? "decline" : "withdraw")}>
              {dialog === "decline" ? t("decline") : t("sendWithdrawal")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}
