"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, HandHeart, HeartHandshake, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { expressInterestAction, withdrawInterestAction } from "@/app/(site)/opportunities/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/native-select";
import { ChoiceChips } from "@/components/ui/choice-chips";

export type InterestState = {
  status: "none" | "interested" | "withdrawn" | "allocated" | "not_selected";
  dateIds: string[];
};

/**
 * "I'd love to help": choose dates, read a friendly reminder, confirm.
 * Volunteers can change dates or withdraw any time before allocation.
 */
export function InterestPanel({
  requestId,
  dates,
  state,
  accountStatus,
}: {
  requestId: string;
  dates: Array<{ id: string; label: string; full: boolean }>;
  state: InterestState;
  accountStatus: "pending" | "active" | "disabled" | "archived";
}) {
  const t = useTranslations("interest");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const router = useRouter();
  const open = dates.filter((d) => !d.full);
  const [selected, setSelected] = React.useState<string[]>(state.dateIds.length ? state.dateIds : open.length === 1 ? [open[0].id] : []);
  const [confirming, setConfirming] = React.useState(false);
  const [withdrawing, setWithdrawing] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  if (accountStatus === "pending") {
    return <p className="text-center font-medium">{t("pendingAccount")}</p>;
  }
  if (accountStatus !== "active") return <p className="text-center font-medium">{t("inactiveAccount")}</p>;

  if (state.status === "allocated") {
    return (
      <div className="space-y-2 text-center">
        <p className="flex items-center justify-center gap-2 font-semibold text-primary">
          <CheckCircle2 className="size-5" aria-hidden="true" /> {t("youAreAllocated")}
        </p>
        <Button asChild variant="outline">
          <Link href="/dashboard">{t("seeAssignment")}</Link>
        </Button>
      </div>
    );
  }

  if (open.length === 0 && state.status !== "interested") {
    return <p className="text-center font-medium">{t("allFilled")}</p>;
  }

  const already = state.status === "interested" || state.status === "not_selected";

  async function submit() {
    setBusy(true);
    const res = await expressInterestAction({ requestId, dateIds: selected, message }).catch(() => null);
    setBusy(false);
    if (!res) return toast.error(te("network"));
    if (!res.ok) return toast.error(te(res.error));
    setConfirming(false);
    toast.success(t("thanks"));
    router.refresh();
  }

  async function withdraw() {
    setBusy(true);
    const res = await withdrawInterestAction(requestId, message).catch(() => null);
    setBusy(false);
    if (!res) return toast.error(te("network"));
    if (!res.ok) return toast.error(te(res.error));
    setWithdrawing(false);
    toast.success(t("withdrawn"));
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {already ? (
        <p className="flex items-center gap-2 font-semibold text-primary">
          <HeartHandshake className="size-5" aria-hidden="true" />
          {state.status === "not_selected" ? t("notSelected") : t("alreadyInterested")}
        </p>
      ) : null}
      {dates.length > 1 ? (
        <ChoiceChips
          name="interest-dates"
          legend={t("chooseDates")}
          hint={t("chooseDatesHint")}
          value={selected}
          onChange={setSelected}
          options={dates.map((d) => ({ value: d.id, label: d.full ? `${d.label} — ${t("filled")}` : d.label }))}
        />
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button size="lg" className="flex-1" disabled={selected.length === 0} onClick={() => setConfirming(true)}>
          <HandHeart aria-hidden="true" /> {already ? t("updateDates") : t("cta")}
        </Button>
        {already ? (
          <Button size="lg" variant="outline" onClick={() => setWithdrawing(true)}>
            <Undo2 aria-hidden="true" /> {t("withdraw")}
          </Button>
        ) : null}
      </div>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent closeLabel={tc("close")}>
          <DialogTitle>{t("reminderTitle")}</DialogTitle>
          <DialogDescription className="text-base text-foreground">{t("reminder")}</DialogDescription>
          <ul className="mt-3 list-disc space-y-1 pl-6">
            {dates.filter((d) => selected.includes(d.id)).map((d) => (
              <li key={d.id}>{d.label}</li>
            ))}
          </ul>
          <div className="mt-4">
            <FormField id="interest-message" label={t("messageLabel")} hint={t("messageHint")} optionalLabel={tc("optional")}>
              {(a) => <Textarea {...a} rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />}
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              {tc("cancel")}
            </Button>
            <Button loading={busy} onClick={submit}>
              {t("confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={withdrawing} onOpenChange={setWithdrawing}>
        <DialogContent closeLabel={tc("close")}>
          <DialogTitle>{t("withdrawTitle")}</DialogTitle>
          <DialogDescription>{t("withdrawBody")}</DialogDescription>
          <div className="mt-4">
            <FormField id="withdraw-reason" label={t("reason")} optionalLabel={tc("optional")}>
              {(a) => <Textarea {...a} rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />}
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setWithdrawing(false)}>
              {tc("cancel")}
            </Button>
            <Button variant="destructive" loading={busy} onClick={withdraw}>
              {t("withdraw")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
