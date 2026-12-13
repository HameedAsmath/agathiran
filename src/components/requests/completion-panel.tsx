"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, CircleSlash } from "lucide-react";
import { confirmCompletionAction } from "@/app/(site)/admin/requests/allocation-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/native-select";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { useAdminAction } from "@/components/admin/use-sensitive-action";

/** After the dates pass: was the help given? (Never assumed automatically.) */
export function CompletionPanel({ requestId, volunteers }: { requestId: string; volunteers: Array<{ allocationId: string; label: string }> }) {
  const t = useTranslations("completion");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const [outcome, setOutcome] = React.useState<"yes" | "no" | null>(null);
  const [noShow, setNoShow] = React.useState<string[]>([]);
  const [reason, setReason] = React.useState("");
  const [people, setPeople] = React.useState("");

  async function submit() {
    const res = await run(
      () =>
        confirmCompletionAction({
          requestId,
          completed: outcome === "yes",
          reason,
          noShow,
          peopleHelped: people ? Number(people) : null,
        }),
      outcome === "yes" ? t("doneYes") : t("doneNo"),
    );
    if (res?.ok) router.refresh();
  }

  return (
    <section aria-labelledby="completion-title" className="space-y-4 rounded-2xl border-2 border-accent bg-accent-soft p-5">
      <h2 id="completion-title" className="font-sans text-xl font-semibold">
        {t("title")}
      </h2>
      <p>{t("lead")}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant={outcome === "yes" ? "default" : "outline"} size="lg" aria-pressed={outcome === "yes"} onClick={() => setOutcome("yes")}>
          <CheckCircle2 aria-hidden="true" /> {t("yes")}
        </Button>
        <Button variant={outcome === "no" ? "destructive" : "outline"} size="lg" aria-pressed={outcome === "no"} onClick={() => setOutcome("no")}>
          <CircleSlash aria-hidden="true" /> {t("no")}
        </Button>
      </div>
      {outcome === "yes" ? (
        <div className="space-y-3">
          {volunteers.length ? (
            <ChoiceChips
              name="no-show"
              legend={t("noShowLegend")}
              hint={t("noShowHint")}
              value={noShow}
              onChange={setNoShow}
              options={volunteers.map((v) => ({ value: v.allocationId, label: v.label }))}
            />
          ) : null}
          <FormField id="people-helped" label={t("peopleHelped")} optionalLabel="optional">
            {(a) => <Input {...a} type="number" min={0} max={1000} inputMode="numeric" className="w-32" value={people} onChange={(e) => setPeople(e.target.value)} />}
          </FormField>
        </div>
      ) : null}
      {outcome === "no" ? (
        <FormField id="not-done-reason" label={t("reason")} hint={t("reasonHint")} required>
          {(a) => <Textarea {...a} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </FormField>
      ) : null}
      {outcome ? (
        <Button size="lg" loading={pending} disabled={outcome === "no" && reason.trim().length < 3} onClick={submit}>
          {t("confirm")}
        </Button>
      ) : null}
      {dialog}
    </section>
  );
}
