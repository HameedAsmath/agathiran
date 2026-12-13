"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { saveEngagementSettingsAction } from "@/app/(site)/admin/settings/actions";
import { useAdminAction } from "@/components/admin/use-sensitive-action";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

export type Thresholds = { new_days: number; no_login_days: number; no_activity_days: number; no_interest_days: number };
const KEYS = ["new_days", "no_login_days", "no_activity_days", "no_interest_days"] as const;

export function EngagementSettingsForm({ initial }: { initial: Thresholds }) {
  const t = useTranslations("settingsAdmin");
  const { run, pending, dialog } = useAdminAction();
  const [values, setValues] = React.useState<Thresholds>(initial);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() => saveEngagementSettingsAction(values));
    if (res?.ok) {
      toast.success(t("saved", { count: res.data?.changed ?? 0 }));
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {KEYS.map((k) => (
          <FormField key={k} id={`th-${k}`} label={t(`field.${k}`)} hint={t(`hint.${k}`)} required>
            {(a) => (
              <div className="flex items-center gap-2">
                <Input
                  {...a}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={3650}
                  value={values[k]}
                  onChange={(e) => setValues((v) => ({ ...v, [k]: Number(e.target.value) }))}
                  className="w-28"
                  required
                />
                <span>{t("days")}</span>
              </div>
            )}
          </FormField>
        ))}
      </div>
      <Button type="submit" loading={pending}>
        {t("save")}
      </Button>
      {dialog}
    </form>
  );
}
