"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Archive,
  CheckCircle2,
  Copy,
  EyeOff,
  Image as ImageIcon,
  Megaphone,
  Pencil,
  RotateCcw,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import {
  deleteDraftAction,
  duplicateRequestAction,
  setRequestStatusAction,
} from "@/app/(site)/admin/requests/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/native-select";
import { useAdminAction } from "@/components/admin/use-sensitive-action";
import { ShareButtons } from "./share-buttons";
import { NotifyMatching } from "./notify-matching";

type Action = "publish" | "unpublish" | "cancel" | "archive" | "restore";

export function RequestActions({
  id,
  status,
  problems,
  publicUrl,
  title,
  can,
  newOffers = 0,
}: {
  id: string;
  status: string;
  problems: string[];
  publicUrl: string;
  title: string;
  can: {
    edit: boolean;
    publish: boolean;
    archive: boolean;
    create: boolean;
    delete: boolean;
  };
  /** Volunteer offers nobody has looked at yet (shown as a badge on "Volunteers"). */
  newOffers?: number;
}) {
  const t = useTranslations("requestAdmin");
  const tc = useTranslations("common");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const [confirm, setConfirm] = React.useState<Action | "delete" | null>(null);
  const [checked, setChecked] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [published, setPublished] = React.useState(false);

  async function doAction(action: Action) {
    const res = await run(
      () => setRequestStatusAction({ id, action, note }),
      t(`done.${action}`),
    );
    if (res && !res.ok && res.error === "notReady") {
      // Server re-validated: show what's missing.
      return;
    }
    if (res?.ok) {
      setConfirm(null);
      setNote("");
      setChecked(false);
      if (action === "publish") setPublished(true);
      router.refresh();
    }
  }

  const open = (a: Action | "delete") => {
    setChecked(false);
    setConfirm(a);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {can.edit && ["draft", "published"].includes(status) ? (
          <Button asChild variant="outline">
            <Link href={`/admin/requests/${id}/edit`}>
              <Pencil aria-hidden="true" /> {t("edit")}
            </Link>
          </Button>
        ) : null}
        {can.publish && status === "draft" ? (
          <Button onClick={() => open("publish")}>
            <Megaphone aria-hidden="true" /> {t("publish")}
          </Button>
        ) : null}
        {can.publish && status === "published" ? (
          <Button variant="outline" onClick={() => open("unpublish")}>
            <EyeOff aria-hidden="true" /> {t("unpublish")}
          </Button>
        ) : null}
        {[
          "published",
          "awaiting_completion",
          "completed",
          "not_completed",
        ].includes(status) ? (
          <Button
            asChild
            variant={status === "awaiting_completion" ? "default" : "outline"}
          >
            <Link href={`/admin/requests/${id}/allocate`}>
              <Users aria-hidden="true" />{" "}
              {status === "awaiting_completion"
                ? t("confirmCompletion")
                : t("volunteers")}
              {newOffers > 0 ? (
                <span className="ml-1 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
                  {newOffers}
                  <span className="sr-only"> {t("newOffersLabel")}</span>
                </span>
              ) : null}
            </Link>
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <Link href={`/admin/requests/${id}/poster`}>
            <ImageIcon aria-hidden="true" /> {t("poster")}
          </Link>
        </Button>
        {can.create ? (
          <Button
            variant="outline"
            loading={pending && confirm === null}
            onClick={async () => {
              const res = await run(
                () => duplicateRequestAction(id),
                t("done.duplicate"),
              );
              if (res?.ok && res.data)
                router.push(`/admin/requests/${res.data.id}/edit`);
            }}
          >
            <Copy aria-hidden="true" /> {t("duplicate")}
          </Button>
        ) : null}
        {can.archive &&
        !["completed", "not_completed", "cancelled", "archived"].includes(
          status,
        ) ? (
          <Button variant="ghost" onClick={() => open("cancel")}>
            <XCircle aria-hidden="true" /> {t("cancel")}
          </Button>
        ) : null}
        {can.archive && status !== "published" && status !== "archived" ? (
          <Button variant="ghost" onClick={() => open("archive")}>
            <Archive aria-hidden="true" /> {t("archive")}
          </Button>
        ) : null}
        {can.archive && (status === "archived" || status === "cancelled") ? (
          <Button variant="ghost" onClick={() => open("restore")}>
            <RotateCcw aria-hidden="true" /> {t("restore")}
          </Button>
        ) : null}
        {can.delete && status === "draft" ? (
          <Button variant="ghost" onClick={() => open("delete")}>
            <Trash2 aria-hidden="true" /> {t("deleteDraft")}
          </Button>
        ) : null}
      </div>

      {status === "published" || published ? (
        <div className="flex flex-wrap gap-2">
          {can.publish ? <NotifyMatching requestId={id} /> : null}
          <ShareButtons url={publicUrl} title={title} />
        </div>
      ) : null}

      <Dialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
      >
        <DialogContent closeLabel={tc("close")}>
          {confirm === "publish" ? (
            <>
              <DialogTitle>{t("confirm.publishTitle")}</DialogTitle>
              {problems.length ? (
                <>
                  <DialogDescription>{t("confirm.notReady")}</DialogDescription>
                  <ul className="mt-3 list-disc space-y-1 pl-6">
                    {problems.map((p) => (
                      <li key={p}>{t(`problem.${p}`)}</li>
                    ))}
                  </ul>
                  <DialogFooter>
                    <Button asChild>
                      <Link href={`/admin/requests/${id}/edit`}>
                        {t("edit")}
                      </Link>
                    </Button>
                  </DialogFooter>
                </>
              ) : (
                <>
                  <DialogDescription>
                    {t("confirm.publishBody")}
                  </DialogDescription>
                  <div className="mt-4 flex items-start gap-3 rounded-xl border p-3">
                    <Checkbox
                      id="publish-check"
                      checked={checked}
                      onCheckedChange={(v) => setChecked(v === true)}
                      className="mt-0.5"
                    />
                    <label htmlFor="publish-check" className="cursor-pointer">
                      {t("confirm.publishCheck")}
                    </label>
                  </div>
                  <DialogFooter>
                    <Button variant="ghost" onClick={() => setConfirm(null)}>
                      {tc("cancel")}
                    </Button>
                    <Button
                      disabled={!checked}
                      loading={pending}
                      onClick={() => doAction("publish")}
                    >
                      <CheckCircle2 aria-hidden="true" /> {t("publishNow")}
                    </Button>
                  </DialogFooter>
                </>
              )}
            </>
          ) : confirm ? (
            <>
              <DialogTitle>{t(`confirm.${confirm}Title`)}</DialogTitle>
              <DialogDescription>
                {t(`confirm.${confirm}Body`)}
              </DialogDescription>
              {confirm !== "delete" ? (
                <div className="mt-4">
                  <FormField
                    id="status-note"
                    label={t("confirm.note")}
                    optionalLabel={tc("optional")}
                  >
                    {(a) => (
                      <Textarea
                        {...a}
                        maxLength={500}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                      />
                    )}
                  </FormField>
                </div>
              ) : null}
              <DialogFooter>
                <Button variant="ghost" onClick={() => setConfirm(null)}>
                  {tc("cancel")}
                </Button>
                <Button
                  variant={confirm === "restore" ? "default" : "destructive"}
                  loading={pending}
                  onClick={async () => {
                    if (confirm === "delete") {
                      const res = await run(
                        () => deleteDraftAction(id),
                        t("done.delete"),
                      );
                      if (res?.ok) router.push("/admin/requests");
                    } else {
                      await doAction(confirm);
                    }
                  }}
                >
                  {t("confirm.yes")}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
      {dialog}
    </div>
  );
}
