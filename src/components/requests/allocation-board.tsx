"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Award, Check, CircleAlert, HandHeart, Languages, MapPin, ShieldCheck, Tag, UserPlus, UserX, X } from "lucide-react";
import {
  allocateAction,
  cancelAllocationAction,
  cancelExternalAction,
  decideWithdrawalAction,
  recordExternalAction,
} from "@/app/(site)/admin/requests/allocation-actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { useAdminAction } from "@/components/admin/use-sensitive-action";

export type BoardDate = { id: string; label: string; needed: number; filled: number; external: number; isPast: boolean };
export type BoardAllocation = { id: string; volunteerId: string; name: string; status: string; isBackup: boolean; withdrawalId: string | null; withdrawalReason: string | null; isLate: boolean };
export type BoardExternal = { id: string; name: string; phone: string | null; notes: string | null };
export type Suggestion = {
  user_id: string; full_name: string; area: string | null; district_en: string | null; verified: boolean; gender: string | null;
  interested: boolean; interest_message: string | null; location_match: boolean; category_match: boolean; language_match: boolean;
  day_match: boolean; completed_count: number; withdrawal_count: number; no_show_count: number; already_allocated: boolean;
};

export function AllocationBoard({
  requestId,
  dates,
  selectedDateId,
  allocations,
  externals,
  suggestions,
  canExternal,
  preferredGender,
}: {
  requestId: string;
  dates: BoardDate[];
  selectedDateId: string;
  allocations: BoardAllocation[];
  externals: BoardExternal[];
  suggestions: Suggestion[];
  canExternal: boolean;
  preferredGender: string | null;
}) {
  const t = useTranslations("allocation");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const date = dates.find((d) => d.id === selectedDateId);
  const full = date ? date.filled >= date.needed : true;
  const [extName, setExtName] = React.useState("");
  const [extPhone, setExtPhone] = React.useState("");
  const [extNotes, setExtNotes] = React.useState("");
  // Stay on the date being worked on (otherwise the page would jump to the next open date).
  const done = (ok?: boolean) => {
    if (!ok) return;
    router.replace(`/admin/requests/${requestId}/allocate?date=${selectedDateId}`, { scroll: false });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Date picker */}
      <nav aria-label={t("dates")} className="-mx-1 overflow-x-auto">
        <ul className="flex gap-2 px-1 pb-1">
          {dates.map((d) => {
            const isFull = d.filled >= d.needed;
            return (
              <li key={d.id}>
                <Link
                  href={`/admin/requests/${requestId}/allocate?date=${d.id}`}
                  aria-current={d.id === selectedDateId ? "page" : undefined}
                  className="flex min-h-14 flex-col justify-center whitespace-nowrap rounded-xl border-2 px-4 py-1 aria-[current=page]:border-primary aria-[current=page]:bg-primary-soft"
                >
                  <span className="font-semibold">{d.label}</span>
                  <span className={`text-sm ${isFull ? "text-success" : "text-warning"}`}>
                    {isFull ? "✓ " : "● "}
                    {t("filledOf", { filled: d.filled, needed: d.needed })}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {date ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
          {/* Who is assigned */}
          <section aria-labelledby="assigned-title" className="space-y-3 rounded-2xl border bg-card p-5">
            <h2 id="assigned-title" className="font-sans text-xl font-semibold">
              {t("assigned")} · {t("filledOf", { filled: date.filled, needed: date.needed })}
            </h2>
            {allocations.length === 0 && externals.length === 0 ? <p className="text-muted-foreground">{t("noneYet")}</p> : null}
            <ul className="space-y-2">
              {allocations.map((a) => (
                <li key={a.id} className={`rounded-xl border p-3 ${a.withdrawalId ? "border-destructive/50 bg-destructive/5" : ""}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/users/${a.volunteerId}`} className="font-semibold underline-offset-4 hover:underline">
                      {a.name}
                    </Link>
                    <Badge variant={a.status === "accepted" ? "default" : "muted"}>{t(`status.${a.status}`)}</Badge>
                    {a.isBackup ? <Badge variant="accent">{t("backup")}</Badge> : null}
                    {!date.isPast && ["proposed", "accepted"].includes(a.status) ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="ml-auto"
                        aria-label={t("removeNamed", { name: a.name })}
                        onClick={async () => done((await run(() => cancelAllocationAction({ allocationId: a.id }), t("removed")))?.ok)}
                      >
                        <X aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                  {a.withdrawalId ? (
                    <div className="mt-2 space-y-2">
                      <p className="flex items-start gap-1 text-sm font-medium text-destructive">
                        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        {a.isLate ? t("lateWithdrawal") : t("wantsToWithdraw")}
                        {a.withdrawalReason ? ` — “${a.withdrawalReason}”` : ""}
                      </p>
                      <div className="flex gap-2">
                        <Button size="sm" loading={pending} onClick={async () => done((await run(() => decideWithdrawalAction({ withdrawalId: a.withdrawalId, approve: true }), t("withdrawalApproved")))?.ok)}>
                          {t("approveWithdrawal")}
                        </Button>
                        <Button size="sm" variant="outline" loading={pending} onClick={async () => done((await run(() => decideWithdrawalAction({ withdrawalId: a.withdrawalId, approve: false }), t("withdrawalDeclined")))?.ok)}>
                          {t("keepAssigned")}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </li>
              ))}
              {externals.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed p-3">
                  <span className="font-semibold">{e.name}</span>
                  <Badge variant="muted">{t("outside")}</Badge>
                  {e.phone ? <span className="text-sm text-muted-foreground">{e.phone}</span> : null}
                  {canExternal ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto"
                      aria-label={t("removeNamed", { name: e.name })}
                      onClick={async () => done((await run(() => cancelExternalAction(e.id), t("removed")))?.ok)}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  ) : null}
                  {e.notes ? <p className="w-full text-sm text-muted-foreground">{e.notes}</p> : null}
                </li>
              ))}
            </ul>

            {canExternal && !full && !date.isPast ? (
              <details className="rounded-xl border">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 font-medium">
                  <UserPlus className="size-4" aria-hidden="true" /> {t("addOutside")}
                </summary>
                <form
                  className="space-y-3 border-t p-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await run(() => recordExternalAction({ dateId: date.id, name: extName, phone: extPhone, notes: extNotes }), t("outsideAdded"));
                    if (res?.ok) {
                      setExtName("");
                      setExtPhone("");
                      setExtNotes("");
                      done(true);
                    }
                  }}
                >
                  <p className="text-sm text-muted-foreground">{t("outsideHint")}</p>
                  <FormField id="ext-name" label={t("outsideName")} required>
                    {(a) => <Input {...a} value={extName} maxLength={120} onChange={(e) => setExtName(e.target.value)} />}
                  </FormField>
                  <FormField id="ext-phone" label={t("outsidePhone")} optionalLabel="optional">
                    {(a) => <Input {...a} type="tel" value={extPhone} maxLength={20} onChange={(e) => setExtPhone(e.target.value)} />}
                  </FormField>
                  <FormField id="ext-notes" label={t("notes")} optionalLabel="optional">
                    {(a) => <Input {...a} value={extNotes} maxLength={500} onChange={(e) => setExtNotes(e.target.value)} />}
                  </FormField>
                  <Button type="submit" disabled={extName.trim().length < 2} loading={pending}>
                    {t("saveOutside")}
                  </Button>
                </form>
              </details>
            ) : null}
          </section>

          {/* Candidates */}
          <section aria-labelledby="cand-title" className="space-y-3 rounded-2xl border bg-card p-5">
            <h2 id="cand-title" className="font-sans text-xl font-semibold">
              {t("candidates")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("candidatesHint")}</p>
            {suggestions.length === 0 ? <p className="text-muted-foreground">{t("noCandidates")}</p> : null}
            <ul className="space-y-2">
              {suggestions
                .filter((s) => !s.already_allocated)
                .map((s) => (
                  <li key={s.user_id} className="space-y-2 rounded-xl border p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/users/${s.user_id}`} className="font-semibold underline-offset-4 hover:underline">
                        {s.full_name}
                      </Link>
                      {s.interested ? (
                        <Badge>
                          <HandHeart aria-hidden="true" /> {t("offered")}
                        </Badge>
                      ) : null}
                      {s.verified ? (
                        <Badge variant="muted">
                          <ShieldCheck aria-hidden="true" /> {t("verified")}
                        </Badge>
                      ) : null}
                      {preferredGender && preferredGender !== "any" && s.gender && s.gender !== preferredGender ? (
                        <Badge variant="urgent">{t("genderMismatch")}</Badge>
                      ) : null}
                    </div>
                    <p className="text-sm text-muted-foreground">{[s.area, s.district_en].filter(Boolean).join(", ")}</p>
                    {s.interest_message ? <p className="text-sm italic">“{s.interest_message}”</p> : null}
                    <ul className="flex flex-wrap gap-1.5 text-xs" aria-label={t("matchDetails")}>
                      <Match ok={s.location_match} icon={<MapPin className="size-3.5" aria-hidden="true" />} label={t("matchPlace")} />
                      <Match ok={s.category_match} icon={<Tag className="size-3.5" aria-hidden="true" />} label={t("matchSkill")} />
                      <Match ok={s.language_match} icon={<Languages className="size-3.5" aria-hidden="true" />} label={t("matchLanguage")} />
                      <Match ok={s.day_match} icon={<Check className="size-3.5" aria-hidden="true" />} label={t("matchDay")} />
                    </ul>
                    <p className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="inline-flex items-center gap-1">
                        <Award className="size-4 text-primary" aria-hidden="true" /> {t("helpedTimes", { count: s.completed_count })}
                      </span>
                      {s.withdrawal_count ? <span>{t("withdrawals", { count: s.withdrawal_count })}</span> : null}
                      {s.no_show_count ? (
                        <span className="inline-flex items-center gap-1 text-destructive">
                          <UserX className="size-4" aria-hidden="true" /> {t("noShows", { count: s.no_show_count })}
                        </span>
                      ) : null}
                    </p>
                    {!date.isPast ? (
                      <div className="flex gap-2">
                        <Button size="sm" disabled={full} loading={pending} onClick={async () => done((await run(() => allocateAction({ dateId: date.id, volunteerId: s.user_id }), t("allocated", { name: s.full_name })))?.ok)}>
                          {t("allocate")}
                        </Button>
                        <Button size="sm" variant="outline" loading={pending} onClick={async () => done((await run(() => allocateAction({ dateId: date.id, volunteerId: s.user_id, backup: true }), t("backupAdded")))?.ok)}>
                          {t("addBackup")}
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
            </ul>
          </section>
        </div>
      ) : null}
      {dialog}
    </div>
  );
}

function Match({ ok, icon, label }: { ok: boolean; icon: React.ReactNode; label: string }) {
  return (
    <li className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${ok ? "border-primary/40 text-primary" : "text-muted-foreground line-through"}`}>
      {icon} <span className="sr-only">{ok ? "✓" : "✗"}</span>
      {label}
    </li>
  );
}
