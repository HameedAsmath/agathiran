"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Flag, ShieldAlert } from "lucide-react";
import { flagUserAction, reviewFlagAction } from "@/app/(site)/admin/flags/actions";
import { useAdminAction } from "@/components/admin/use-sensitive-action";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect, Textarea } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

export type FlagView = {
  id: string;
  userId: string;
  userName: string;
  reason: string;
  message: string | null;
  status: "open" | "under_review" | "cleared" | "confirmed";
  flaggedBy: string;
  flaggedAt: string;
  resolvedBy: string | null;
  resolvedAt: string | null;
  note: string | null;
};

const STATUS_STYLE: Record<FlagView["status"], string> = {
  open: "bg-destructive/10 border-destructive/40",
  under_review: "bg-accent-soft border-accent",
  cleared: "bg-secondary",
  confirmed: "bg-destructive/15 border-destructive",
};

/** "Flag this account" button + dialog. */
export function FlagUserButton({ userId, name }: { userId: string; name: string }) {
  const t = useTranslations("flags");
  const { run, pending, dialog } = useAdminAction();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [message, setMessage] = React.useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() => flagUserAction({ userId, reason, message }), t("flagged"));
    if (res?.ok) {
      setOpen(false);
      setReason("");
      setMessage("");
    }
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Flag aria-hidden="true" /> {t("flagButton")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={t("close")}>
          <form onSubmit={submit}>
            <DialogTitle>{t("flagTitle", { name })}</DialogTitle>
            <DialogDescription>{t("flagExplain")}</DialogDescription>
            <div className="mt-4 space-y-3">
              <FormField id="flag-reason" label={t("reason")} required hint={t("reasonHint")}>
                {(a) => <Input {...a} value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} maxLength={200} required />}
              </FormField>
              <FormField id="flag-message" label={t("internalMessage")} optionalLabel={t("optional")} hint={t("internalHint")}>
                {(a) => <Textarea {...a} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} rows={4} />}
              </FormField>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit" loading={pending} disabled={reason.trim().length < 3}>
                {t("flagConfirm")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {dialog}
    </>
  );
}

/** One flag with its history and (for managers) a review control. */
export function FlagCard({ flag, canManage, showUser }: { flag: FlagView; canManage: boolean; showUser?: boolean }) {
  const t = useTranslations("flags");
  const { run, pending, dialog } = useAdminAction();
  const [editing, setEditing] = React.useState(false);
  const [status, setStatus] = React.useState<FlagView["status"]>(flag.status === "open" ? "under_review" : flag.status);
  const [note, setNote] = React.useState("");
  const needsNote = status === "cleared" || status === "confirmed";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() => reviewFlagAction({ flagId: flag.id, status, note }), t("updated"));
    if (res?.ok) {
      setEditing(false);
      setNote("");
    }
  }

  return (
    <article className={cn("space-y-2 rounded-xl border p-4", STATUS_STYLE[flag.status])}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          {showUser ? (
            <a href={`/admin/users/${flag.userId}`} className="font-semibold underline-offset-4 hover:underline">
              {flag.userName}
            </a>
          ) : null}
          <p className={cn("flex items-center gap-2", showUser ? "text-sm" : "font-semibold")}>
            <ShieldAlert className="size-4 shrink-0" aria-hidden="true" /> {flag.reason}
          </p>
        </div>
        <span className="rounded-full border bg-card px-2.5 py-0.5 text-xs font-semibold">{t(`status.${flag.status}`)}</span>
      </div>
      {flag.message ? <p className="whitespace-pre-line text-sm">{flag.message}</p> : null}
      <p className="text-xs text-muted-foreground">{t("flaggedBy", { name: flag.flaggedBy, when: flag.flaggedAt })}</p>
      {flag.note ? (
        <p className="rounded-lg bg-card p-2 text-sm">
          <span className="font-semibold">{t("resolution")}:</span> {flag.note}
          {flag.resolvedBy ? <span className="block text-xs text-muted-foreground">{t("resolvedBy", { name: flag.resolvedBy, when: flag.resolvedAt ?? "" })}</span> : null}
        </p>
      ) : null}
      {canManage && !editing ? (
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          {t("review")}
        </Button>
      ) : null}
      {canManage && editing ? (
        <form onSubmit={save} className="space-y-3 rounded-lg bg-card p-3">
          <div>
            <label htmlFor={`st-${flag.id}`} className="mb-1 block text-sm font-medium">
              {t("newStatus")}
            </label>
            <NativeSelect id={`st-${flag.id}`} value={status} onChange={(e) => setStatus(e.target.value as FlagView["status"])}>
              {(["open", "under_review", "cleared", "confirmed"] as const).map((s) => (
                <option key={s} value={s}>
                  {t(`status.${s}`)}
                </option>
              ))}
            </NativeSelect>
            <p className="mt-1 text-xs text-muted-foreground">{t(`statusHint.${status}`)}</p>
          </div>
          <FormField id={`note-${flag.id}`} label={t("note")} required={needsNote} optionalLabel={t("optional")}>
            {(a) => <Textarea {...a} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} required={needsNote} />}
          </FormField>
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={pending} disabled={needsNote && note.trim().length < 3}>
              {t("save")}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : null}
      {dialog}
    </article>
  );
}
