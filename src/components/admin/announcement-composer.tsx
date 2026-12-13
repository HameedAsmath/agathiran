"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Eye, Megaphone, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { previewAudienceAction, sendAnnouncementAction } from "@/app/(site)/admin/announcements/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect, Textarea } from "@/components/ui/native-select";
import { ChoiceChips, ToggleRow } from "@/components/ui/choice-chips";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { useAdminAction } from "./use-sensitive-action";

type Opt = { value: string; label: string };

export function AnnouncementComposer({
  districts,
  languages,
  categories,
  tags,
  requests,
  template,
}: {
  districts: Opt[];
  languages: Opt[];
  categories: Opt[];
  tags: Opt[];
  requests: Opt[];
  template: string;
}) {
  const t = useTranslations("announce");
  const tc = useTranslations("common");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const [key, setKey] = React.useState(() => crypto.randomUUID());
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [district, setDistrict] = React.useState<string[]>([]);
  const [lang, setLang] = React.useState<string[]>([]);
  const [cats, setCats] = React.useState<string[]>([]);
  const [tagIds, setTagIds] = React.useState<string[]>([]);
  const [interestedIn, setInterestedIn] = React.useState("");
  const [email, setEmail] = React.useState(true);
  const [push, setPush] = React.useState(true);
  const [preview, setPreview] = React.useState<{ total: number; sample: string[] } | null>(null);
  const [confirming, setConfirming] = React.useState(false);

  const filter = { district_ids: district.map(Number), languages: lang, category_ids: cats.map(Number), tag_ids: tagIds, interested_in: interestedIn };
  const channels = ["in_app", ...(email ? ["email"] : []), ...(push ? ["push"] : [])];

  async function doPreview(thenConfirm = false) {
    const res = await run(() => previewAudienceAction(filter));
    if (res?.ok && res.data) {
      setPreview(res.data);
      if (thenConfirm) setConfirming(true);
    }
  }

  async function send() {
    const res = await run(() => sendAnnouncementAction({ title, body, filter, channels, key }));
    if (res?.ok) {
      toast.success(t("sent", { count: res.data?.recipients ?? 0 }));
      setConfirming(false);
      setTitle("");
      setBody("");
      setPreview(null);
      setKey(crypto.randomUUID());
      router.refresh();
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
      <section aria-labelledby="audience-title" className="space-y-4 rounded-2xl border bg-card p-5">
        <h2 id="audience-title" className="flex items-center gap-2 font-sans text-xl font-semibold">
          <Users className="size-5 text-primary" aria-hidden="true" /> {t("audience")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("audienceHint")}</p>
        <ChoiceChips name="a-district" legend={t("districts")} value={district} onChange={setDistrict} options={districts} />
        <ChoiceChips name="a-lang" legend={t("languages")} value={lang} onChange={setLang} options={languages} />
        <ChoiceChips name="a-cat" legend={t("kinds")} value={cats} onChange={setCats} options={categories} />
        {tags.length ? <ChoiceChips name="a-tags" legend={t("tags")} value={tagIds} onChange={setTagIds} options={tags} /> : null}
        <FormField id="a-req" label={t("interestedIn")} optionalLabel={tc("optional")}>
          {(a) => (
            <NativeSelect {...a} value={interestedIn} onChange={(e) => setInterestedIn(e.target.value)}>
              <option value="">—</option>
              {requests.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <Button variant="outline" onClick={() => doPreview()} loading={pending}>
          <Eye aria-hidden="true" /> {t("previewAudience")}
        </Button>
        {preview ? (
          <p role="status" className="rounded-xl bg-secondary p-3">
            <strong>{t("recipients", { count: preview.total })}</strong>
            {preview.sample.length ? <span className="block text-sm text-muted-foreground">{preview.sample.join(", ")}{preview.total > preview.sample.length ? "…" : ""}</span> : null}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="message-title" className="space-y-4 rounded-2xl border bg-card p-5">
        <h2 id="message-title" className="flex items-center gap-2 font-sans text-xl font-semibold">
          <Megaphone className="size-5 text-primary" aria-hidden="true" /> {t("message")}
        </h2>
        <FormField id="a-title" label={t("subject")} required>
          {(a) => <Input {...a} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />}
        </FormField>
        <FormField id="a-body" label={t("body")} required>
          {(a) => <Textarea {...a} rows={6} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} />}
        </FormField>
        <Button variant="ghost" size="sm" onClick={() => setBody((b) => (b ? `${b}\n\n${template}` : template))}>
          <Sparkles aria-hidden="true" /> {t("useTemplate")}
        </Button>
        <fieldset className="space-y-2">
          <legend className="font-semibold">{t("channels")}</legend>
          <p className="text-sm text-muted-foreground">{t("inAppAlways")}</p>
          <ToggleRow label={t("email")} description={t("emailHint")} checked={email} onChange={setEmail} />
          <ToggleRow label={t("push")} checked={push} onChange={setPush} />
        </fieldset>
        <Button size="lg" disabled={title.trim().length < 3 || !body.trim()} loading={pending} onClick={() => doPreview(true)}>
          {t("review")}
        </Button>
      </section>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent closeLabel={tc("close")}>
          <DialogTitle>{t("confirmTitle")}</DialogTitle>
          <DialogDescription>{t("confirmBody")}</DialogDescription>
          <dl className="mt-4 space-y-3">
            <div>
              <dt className="text-sm font-semibold text-muted-foreground">{t("audience")}</dt>
              <dd>{t("recipients", { count: preview?.total ?? 0 })}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-muted-foreground">{t("channels")}</dt>
              <dd>{channels.map((c) => t(`channel.${c}`)).join(", ")}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-muted-foreground">{t("message")}</dt>
              <dd className="rounded-xl bg-secondary p-3">
                <strong>{title}</strong>
                <span className="mt-1 block whitespace-pre-line">{body}</span>
              </dd>
            </div>
          </dl>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              {tc("cancel")}
            </Button>
            <Button disabled={!preview?.total} loading={pending} onClick={send}>
              {t("sendNow", { count: preview?.total ?? 0 })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {dialog}
    </div>
  );
}
