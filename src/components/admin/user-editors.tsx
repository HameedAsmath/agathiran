"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ExternalLink, FileCheck2, FileX2, Plus, X } from "lucide-react";
import { changeRoleAction, openDocumentAction, reviewDocumentAction, setUserTagsAction } from "@/app/(site)/admin/actions";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { useAdminAction } from "./use-sensitive-action";

type Role = { key: string; name: string; is_staff: boolean };

export function RoleManager({
  userId,
  current,
  allRoles,
  districts,
  isSuperAdmin,
  isSelf,
  status,
}: {
  status: "pending" | "active" | "disabled" | "archived";
  userId: string;
  current: Array<{ key: string; name: string; district: string | null; districtId: number | null }>;
  allRoles: Role[];
  districts: Array<{ id: number; name: string }>;
  isSuperAdmin: boolean;
  isSelf: boolean;
}) {
  const t = useTranslations("admin");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const assignable = allRoles.filter((r) => (r.is_staff ? isSuperAdmin : true));
  const [roleKey, setRoleKey] = React.useState("");
  const [district, setDistrict] = React.useState("");

  if (isSelf) return <p className="text-muted-foreground">{t("cannotEditSelf")}</p>;
  const waiting = status === "pending";
  const blocked = status === "disabled" || status === "archived";

  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-2">
        {current.length === 0 ? <li className="text-muted-foreground">{t("noRoles")}</li> : null}
        {current.map((r) => {
          const removable = isSuperAdmin || r.key === "volunteer";
          return (
            <li key={`${r.key}-${r.districtId ?? 0}`} className="inline-flex items-center gap-1 rounded-full border bg-secondary py-1 pl-3 pr-1 text-sm font-semibold">
              {r.name}
              {r.district ? <span className="font-normal text-muted-foreground"> · {r.district}</span> : null}
              {removable ? (
                <button
                  type="button"
                  className="ml-1 inline-flex size-8 items-center justify-center rounded-full hover:bg-background"
                  aria-label={t("removeRole", { role: r.name })}
                  onClick={async () => {
                    const res = await run(() => changeRoleAction({ userId, roleKey: r.key, districtId: r.districtId, remove: true }), t("roleRemoved"));
                    if (res?.ok) router.refresh();
                  }}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {waiting ? <p className="rounded-lg bg-accent-soft p-3 text-sm">{t("roleWaitingHint")}</p> : null}
      {blocked ? <p className="rounded-lg bg-secondary p-3 text-sm">{t("roleBlockedHint")}</p> : null}
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label htmlFor="assign-role" className="sr-only">
            {t("chooseRole")}
          </label>
          <NativeSelect id="assign-role" value={roleKey} onChange={(e) => setRoleKey(e.target.value)}>
            <option value="">{t("chooseRole")}</option>
            {assignable.map((r) => (
              <option key={r.key} value={r.key}>
                {r.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <label htmlFor="assign-district" className="sr-only">
            {t("roleDistrict")}
          </label>
          <NativeSelect id="assign-district" value={district} onChange={(e) => setDistrict(e.target.value)} disabled={!roleKey || roleKey === "volunteer"}>
            <option value="">{t("allDistricts")}</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button
          disabled={!roleKey || blocked}
          loading={pending}
          onClick={async () => {
            const res = await run(
              () => changeRoleAction({ userId, roleKey, districtId: district ? Number(district) : null, approveFirst: waiting }),
              waiting ? t("approvedAndAssigned") : t("roleAssigned"),
            );
            if (res?.ok) {
              setRoleKey("");
              setDistrict("");
              router.refresh();
            }
          }}
        >
          <Plus aria-hidden="true" /> {waiting ? t("approveAndAssign") : t("assign")}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t("rolesHint")}</p>
      {dialog}
    </div>
  );
}

export function TagEditor({ userId, allTags, assigned }: { userId: string; allTags: Array<{ id: string; name: string }>; assigned: string[] }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const [value, setValue] = React.useState(assigned);
  const dirty = value.slice().sort().join() !== assigned.slice().sort().join();
  if (allTags.length === 0) return <p className="text-muted-foreground">{t("noTags")}</p>;
  return (
    <div className="space-y-3">
      <ChoiceChips name="tags" legend={t("tagsLegend")} value={value} onChange={setValue} options={allTags.map((tag) => ({ value: tag.id, label: tag.name }))} />
      <Button
        disabled={!dirty}
        loading={pending}
        onClick={async () => {
          const res = await run(() => setUserTagsAction(userId, value), t("tagsSaved"));
          if (res?.ok) router.refresh();
        }}
      >
        {t("saveTags")}
      </Button>
      {dialog}
    </div>
  );
}

export function DocumentReview({
  documents,
}: {
  documents: Array<{ id: string; original_name: string | null; review_status: string; created_at: string; mime_type: string }>;
}) {
  const t = useTranslations();
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();

  if (documents.length === 0) return <p className="text-muted-foreground">{t("admin.noDocuments")}</p>;

  return (
    <ul className="space-y-3">
      {documents.map((d) => (
        <li key={d.id} className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{d.original_name ?? t("uploads.document")}</p>
            <p className="text-sm text-muted-foreground">
              {t(`uploads.status.${d.review_status}`)} · {new Date(d.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                // Open the window synchronously so popup blockers allow it, then point it at the signed URL.
                const win = window.open("about:blank", "_blank");
                if (win) win.opener = null;
                const res = await run(() => openDocumentAction(d.id));
                if (res?.ok && res.data && win) win.location.href = res.data.url;
                else win?.close();
              }}
            >
              <ExternalLink aria-hidden="true" /> {t("admin.openDocument")}
            </Button>
            {d.review_status === "pending" ? (
              <>
                <Button
                  size="sm"
                  loading={pending}
                  onClick={async () => {
                    const res = await run(() => reviewDocumentAction({ documentId: d.id, decision: "verified" }), t("admin.docVerified"));
                    if (res?.ok) router.refresh();
                  }}
                >
                  <FileCheck2 aria-hidden="true" /> {t("admin.markVerified")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={pending}
                  onClick={async () => {
                    const res = await run(
                      () => reviewDocumentAction({ documentId: d.id, decision: "rejected_document" }),
                      t("admin.docNeedsNew"),
                    );
                    if (res?.ok) router.refresh();
                  }}
                >
                  <FileX2 aria-hidden="true" /> {t("admin.askNewDocument")}
                </Button>
              </>
            ) : null}
          </div>
        </li>
      ))}
      {dialog}
    </ul>
  );
}
