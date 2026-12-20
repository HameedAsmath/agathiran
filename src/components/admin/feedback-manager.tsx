"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { deleteFeedbackAction, saveFeedbackAction, setFeedbackVisibleAction } from "@/app/(site)/admin/feedback/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, Textarea } from "@/components/ui/native-select";
import { FormField } from "@/components/ui/form-field";
import { ToggleRow } from "@/components/ui/choice-chips";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import type { Feedback, PersonKind } from "@/lib/data/feedback";
import { useAdminAction } from "./use-sensitive-action";

type Draft = { id?: string; quoteEn: string; quoteTa: string; name: string; person: PersonKind; visible: boolean; featured: boolean; consent: boolean };
const EMPTY: Draft = { quoteEn: "", quoteTa: "", name: "", person: "helped", visible: true, featured: false, consent: false };
const MAX = 800;

export function FeedbackManager({ items }: { items: Feedback[] }) {
  const t = useTranslations("feedback");
  const tc = useTranslations("common");
  const ta = useTranslations("admin");
  const router = useRouter();
  const { run, pending } = useAdminAction();
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [deleting, setDeleting] = React.useState<Feedback | null>(null);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const lengths = [draft?.quoteEn.trim().length ?? 0, draft?.quoteTa.trim().length ?? 0];
  const textOk = lengths.some((n) => n >= 10) && lengths.every((n) => n === 0 || n >= 10);

  return (
    <div className="space-y-4">
      <Button onClick={() => setDraft(EMPTY)}>
        <Plus aria-hidden="true" /> {t("add")}
      </Button>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">{t("adminNone")}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((f) => {
            const name = f.name ?? t("nameWithheld");
            return (
              <li key={f.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap gap-2">
                  <Badge variant={f.visible ? undefined : "accent"}>
                    {f.visible ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />} {f.visible ? t("shown") : t("hidden")}
                  </Badge>
                  {f.featured ? (
                    <Badge>
                      <Star aria-hidden="true" /> {t("featuredBadge")}
                    </Badge>
                  ) : null}
                </div>
                {[
                  ["en", f.quoteEn],
                  ["ta", f.quoteTa],
                ].map(([lang, text]) =>
                  text ? (
                    <p key={lang} lang={lang!} className="line-clamp-4 whitespace-pre-line break-words">
                      {text}
                    </p>
                  ) : null,
                )}
                <p className="break-words text-sm text-muted-foreground">
                  <strong className="text-foreground">{name}</strong> · {t(`person.${f.person}`)}
                </p>
                <div className="mt-auto flex flex-wrap gap-1 border-t pt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    aria-label={`${f.visible ? t("hide") : t("show")}: ${name}`}
                    onClick={async () => {
                      const res = await run(() => setFeedbackVisibleAction(f.id, !f.visible), f.visible ? t("nowHidden") : t("nowShown"));
                      if (res?.ok) router.refresh();
                    }}
                  >
                    {f.visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />} {f.visible ? t("hide") : t("show")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${t("edit")}: ${name}`}
                    onClick={() =>
                      setDraft({ id: f.id, quoteEn: f.quoteEn ?? "", quoteTa: f.quoteTa ?? "", name: f.name ?? "", person: f.person, visible: f.visible, featured: f.featured, consent: true })
                    }
                  >
                    <Pencil aria-hidden="true" /> {t("edit")}
                  </Button>
                  <Button variant="ghost" size="sm" aria-label={`${ta("delete")}: ${name}`} onClick={() => setDeleting(f)}>
                    <Trash2 aria-hidden="true" /> {ta("delete")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={draft !== null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent closeLabel={tc("close")}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!draft) return;
              const res = await run(() => saveFeedbackAction(draft), t("saved"));
              if (res?.ok) {
                setDraft(null);
                router.refresh();
              }
            }}
          >
            <DialogTitle>{draft?.id ? t("edit") : t("add")}</DialogTitle>
            <DialogDescription>{t("formHint")}</DialogDescription>
            <div className="mt-4 space-y-4">
              <FormField id="fb-ta" label={t("quoteTa")}>
                {(a) => <Textarea {...a} lang="ta" rows={4} maxLength={MAX} value={draft?.quoteTa ?? ""} onChange={(e) => set("quoteTa", e.target.value)} />}
              </FormField>
              <FormField id="fb-en" label={t("quoteEn")}>
                {(a) => <Textarea {...a} lang="en" rows={4} maxLength={MAX} value={draft?.quoteEn ?? ""} onChange={(e) => set("quoteEn", e.target.value)} />}
              </FormField>
              <FormField id="fb-person" label={t("who")}>
                {(a) => (
                  <NativeSelect {...a} value={draft?.person ?? "helped"} onChange={(e) => set("person", e.target.value as PersonKind)}>
                    {(["helped", "family", "volunteer"] as const).map((k) => (
                      <option key={k} value={k}>
                        {t(`person.${k}`)}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
              <FormField id="fb-name" label={t("name")} optionalLabel={tc("optional")} hint={t("nameHint")}>
                {(a) => <Input {...a} maxLength={80} value={draft?.name ?? ""} onChange={(e) => set("name", e.target.value)} />}
              </FormField>
              <ToggleRow label={t("visible")} checked={draft?.visible ?? true} onChange={(v) => set("visible", v)} />
              <ToggleRow label={t("featured")} description={t("featuredHint")} checked={draft?.featured ?? false} onChange={(v) => set("featured", v)} />
              <ToggleRow label={t("consent")} description={t("consentHint")} checked={draft?.consent ?? false} onChange={(v) => set("consent", v)} />
              {!textOk || !draft?.consent ? (
                <p role="status" className="text-sm text-muted-foreground">
                  {!textOk ? t("needText") : t("needConsent")}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
                {tc("cancel")}
              </Button>
              <Button type="submit" disabled={!textOk || !draft?.consent} loading={pending}>
                {tc("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleting !== null} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent closeLabel={tc("close")}>
          <DialogTitle>{t("deleteTitle")}</DialogTitle>
          <DialogDescription>{t("deleteBody")}</DialogDescription>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={async () => {
                if (!deleting) return;
                const res = await run(() => deleteFeedbackAction(deleting.id), t("deleted"));
                if (res?.ok) {
                  setDeleting(null);
                  router.refresh();
                }
              }}
            >
              {ta("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
