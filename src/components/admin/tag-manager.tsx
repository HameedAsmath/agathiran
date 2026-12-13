"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { deleteTagAction, saveTagAction } from "@/app/(site)/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { FormField } from "@/components/ui/form-field";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { TagChip, TAG_COLOR_KEYS } from "./badges";
import { useAdminAction } from "./use-sensitive-action";

type Tag = { id: string; name: string; color: string; description: string | null; user_count: number };

export function TagManager({ tags }: { tags: Tag[] }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const [editing, setEditing] = React.useState<Partial<Tag> | null>(null);
  const [deleting, setDeleting] = React.useState<Tag | null>(null);

  return (
    <div className="space-y-4">
      <Button onClick={() => setEditing({ name: "", color: "teal", description: "" })}>
        <Plus aria-hidden="true" /> {t("newTag")}
      </Button>

      {tags.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">{t("noTags")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tags.map((tag) => (
            <li key={tag.id} className="flex flex-col gap-2 rounded-xl border bg-card p-4">
              <span className="self-start">
                <TagChip name={tag.name} color={tag.color} />
              </span>
              {tag.description ? <p className="text-sm text-muted-foreground">{tag.description}</p> : null}
              <div className="mt-auto flex flex-wrap items-center gap-1 pt-2">
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/admin/users?tag=${tag.id}`}>
                    <Users aria-hidden="true" /> {t("memberCount", { count: tag.user_count })}
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setEditing(tag)} aria-label={t("editTag", { name: tag.name })}>
                  <Pencil aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setDeleting(tag)} aria-label={t("deleteTag", { name: tag.name })}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent closeLabel={tc("close")}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editing) return;
              const res = await run(
                () => saveTagAction({ id: editing.id, name: editing.name, color: editing.color, description: editing.description ?? "" }),
                t("tagSaved"),
              );
              if (res?.ok) {
                setEditing(null);
                router.refresh();
              }
            }}
          >
            <DialogTitle>{editing?.id ? t("editTag", { name: editing.name ?? "" }) : t("newTag")}</DialogTitle>
            <DialogDescription>{t("tagHint")}</DialogDescription>
            <div className="mt-4 space-y-4">
              <FormField id="tag-name" label={t("tagName")} required>
                {(a) => <Input {...a} maxLength={60} value={editing?.name ?? ""} onChange={(e) => setEditing((x) => ({ ...x, name: e.target.value }))} />}
              </FormField>
              <FormField id="tag-color" label={t("tagColor")}>
                {(a) => (
                  <NativeSelect {...a} value={editing?.color ?? "teal"} onChange={(e) => setEditing((x) => ({ ...x, color: e.target.value }))}>
                    {TAG_COLOR_KEYS.map((c) => (
                      <option key={c} value={c}>
                        {t(`colors.${c}`)}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
              <FormField id="tag-desc" label={t("roleDescription")} optionalLabel={tc("optional")}>
                {(a) => <Input {...a} maxLength={200} value={editing?.description ?? ""} onChange={(e) => setEditing((x) => ({ ...x, description: e.target.value }))} />}
              </FormField>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                {tc("cancel")}
              </Button>
              <Button type="submit" disabled={!editing?.name?.trim()} loading={pending}>
                {tc("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleting !== null} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent closeLabel={tc("close")}>
          <DialogTitle>{t("deleteTag", { name: deleting?.name ?? "" })}</DialogTitle>
          <DialogDescription>{t("deleteTagExplain", { count: deleting?.user_count ?? 0 })}</DialogDescription>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={async () => {
                if (!deleting) return;
                const res = await run(() => deleteTagAction(deleting.id), t("tagDeleted"));
                if (res?.ok) {
                  setDeleting(null);
                  router.refresh();
                }
              }}
            >
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {dialog}
    </div>
  );
}
