"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Pencil, Plus } from "lucide-react";
import { saveCategoryAction } from "@/app/(site)/admin/categories/actions";
import { DYNAMIC_FIELDS } from "@/lib/validation/request";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FormField } from "@/components/ui/form-field";
import { ChoiceChips, ToggleRow } from "@/components/ui/choice-chips";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { CategoryIcon } from "@/components/brand/category-icon";
import { useAdminAction } from "./use-sensitive-action";

type Category = {
  id?: number;
  key?: string;
  name_en: string;
  name_ta: string;
  description_en: string;
  description_ta: string;
  form_fields: string[];
  default_bring_en: string;
  default_bring_ta: string;
  sort_order: number;
  is_active: boolean;
};

const empty: Category = { name_en: "", name_ta: "", description_en: "", description_ta: "", form_fields: [], default_bring_en: "", default_bring_ta: "", sort_order: 100, is_active: true };

export function CategoryManager({ categories, locale }: { categories: Category[]; locale: string }) {
  const t = useTranslations("categoryAdmin");
  const tf = useTranslations("requestForm");
  const tc = useTranslations("common");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const [editing, setEditing] = React.useState<Category | null>(null);
  const set = <K extends keyof Category>(k: K, v: Category[K]) => setEditing((e) => (e ? { ...e, [k]: v } : e));
  const fieldLabel = (f: string) => (f === "writing_language" ? tf("writingLanguage") : f === "gate_close_time" ? tf("gateCloseTime") : tf(`fields.${f}`));

  return (
    <div className="space-y-4">
      <Button onClick={() => setEditing({ ...empty })}>
        <Plus aria-hidden="true" /> {t("new")}
      </Button>
      <ul className="grid gap-3 md:grid-cols-2">
        {categories.map((c) => (
          <li key={c.id} className="flex items-start gap-3 rounded-xl border bg-card p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <CategoryIcon categoryKey={c.key ?? ""} className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {locale === "ta" ? c.name_ta : c.name_en} {!c.is_active ? <Badge variant="muted">{t("hidden")}</Badge> : null}
              </p>
              <p className="text-sm text-muted-foreground">{c.form_fields.map(fieldLabel).join(", ") || t("noExtraFields")}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setEditing({ ...c })} aria-label={t("edit", { name: c.name_en })}>
              <Pencil aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent closeLabel={tc("close")} className="sm:max-w-2xl">
          {editing ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await run(() => saveCategoryAction(editing), t("saved"));
                if (res?.ok) {
                  setEditing(null);
                  router.refresh();
                }
              }}
            >
              <DialogTitle>{editing.id ? t("edit", { name: editing.name_en }) : t("new")}</DialogTitle>
              <DialogDescription>{t("hint")}</DialogDescription>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <FormField id="c-en" label={t("nameEn")} required>
                  {(a) => <Input {...a} maxLength={60} value={editing.name_en} onChange={(e) => set("name_en", e.target.value)} />}
                </FormField>
                <FormField id="c-ta" label={t("nameTa")} required>
                  {(a) => <Input {...a} lang="ta" maxLength={60} value={editing.name_ta} onChange={(e) => set("name_ta", e.target.value)} />}
                </FormField>
                <FormField id="c-den" label={t("descEn")}>
                  {(a) => <Input {...a} maxLength={200} value={editing.description_en} onChange={(e) => set("description_en", e.target.value)} />}
                </FormField>
                <FormField id="c-dta" label={t("descTa")}>
                  {(a) => <Input {...a} lang="ta" maxLength={200} value={editing.description_ta} onChange={(e) => set("description_ta", e.target.value)} />}
                </FormField>
                <FormField id="c-ben" label={t("bringEn")}>
                  {(a) => <Input {...a} maxLength={300} value={editing.default_bring_en} onChange={(e) => set("default_bring_en", e.target.value)} />}
                </FormField>
                <FormField id="c-bta" label={t("bringTa")}>
                  {(a) => <Input {...a} lang="ta" maxLength={300} value={editing.default_bring_ta} onChange={(e) => set("default_bring_ta", e.target.value)} />}
                </FormField>
                <FormField id="c-sort" label={t("order")}>
                  {(a) => <Input {...a} type="number" min={0} max={999} value={editing.sort_order} onChange={(e) => set("sort_order", Number(e.target.value) || 0)} />}
                </FormField>
              </div>
              <div className="mt-4 space-y-3">
                <ChoiceChips
                  name="form_fields"
                  legend={t("fields")}
                  hint={t("fieldsHint")}
                  value={editing.form_fields}
                  onChange={(v) => set("form_fields", v)}
                  options={DYNAMIC_FIELDS.map((f) => ({ value: f as string, label: fieldLabel(f) }))}
                />
                <ToggleRow label={t("active")} description={t("activeHint")} checked={editing.is_active} onChange={(v) => set("is_active", v)} />
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                  {tc("cancel")}
                </Button>
                <Button type="submit" loading={pending} disabled={editing.name_en.trim().length < 2 || !editing.name_ta.trim()}>
                  {tc("save")}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
      {dialog}
    </div>
  );
}
