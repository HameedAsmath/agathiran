"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Check, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { ChoiceChips, ToggleRow } from "@/components/ui/choice-chips";
import { SearchMultiSelect } from "@/components/ui/search-multi-select";
import { FormAlert } from "@/components/auth/auth-card";
import {
  saveOnboardingDraftAction,
  saveVolunteerProfileAction,
} from "@/app/(site)/onboarding/actions";
import {
  aboutStep,
  helpStep,
  languagesStep,
  type VolunteerProfileInput,
} from "@/lib/validation/volunteer";
import type { ReferenceData } from "@/lib/data/reference";
import { UploadsPanel, type UploadsPanelProps } from "./uploads-panel";

type Props = {
  /** Where the finish button leads (e.g. back to the request they scanned). */
  returnTo?: string;
  mode: "onboarding" | "edit";
  initial: VolunteerProfileInput;
  /** Kept for older callers; the form is a single page now. */
  startStep?: number;
  reference: ReferenceData;
  locale: string;
  uploads: UploadsPanelProps;
};

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const; // Monday first
/** Option value for "All" in Kinds of help (category ids are always positive). */
const ALL = 0;
/** Only what's needed to match volunteers with requests. Fields no longer asked
 *  (education, emergency contact…) are passed through unchanged, so nothing is lost. */
const VISIBLE_SCHEMAS = [aboutStep, helpStep, languagesStep] as const;

/** Volunteer profile on ONE short page — used for onboarding and for editing later. */
export function OnboardingWizard({
  mode,
  initial,
  reference,
  locale,
  uploads,
  returnTo,
}: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const alertRef = React.useRef<HTMLDivElement>(null);
  const doneRef = React.useRef<HTMLHeadingElement>(null);

  // "Help with anything" is shown as every kind of help ticked.
  const allCategoryIds = reference.categories.map((c) => c.id);
  const form = useForm<VolunteerProfileInput>({
    defaultValues: initial.can_help_anything
      ? { ...initial, category_ids: allCategoryIds }
      : initial,
    mode: "onSubmit",
  });
  const {
    register,
    setValue,
    getValues,
    setError,
    clearErrors,
    control,
    formState,
  } = form;
  const values = useWatch({ control }) as VolunteerProfileInput;
  const errors = formState.errors as Record<
    string,
    { message?: string } | undefined
  >;
  const err = (k: string) =>
    errors[k]?.message ? t(`validation.${errors[k]?.message}`) : undefined;
  const L = (o: { name_en: string; name_ta: string }) =>
    locale === "ta" ? o.name_ta : o.name_en;

  React.useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  function showError(message: string) {
    setFormError(message);
    requestAnimationFrame(() =>
      alertRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }

  function validate(): boolean {
    clearErrors();
    let ok = true;
    for (const schema of VISIBLE_SCHEMAS) {
      const r = schema.safeParse(getValues());
      if (r.success) continue;
      ok = false;
      for (const issue of r.error.issues)
        setError(issue.path.join(".") as keyof VolunteerProfileInput, {
          message: issue.message,
        });
    }
    return ok;
  }

  async function save() {
    setFormError(null);
    if (!validate()) return showError(t("errors.fixErrors"));
    setSaving(true);
    const res = await saveVolunteerProfileAction(getValues()).catch(() => null);
    setSaving(false);
    if (!res) return showError(t("errors.network"));
    if (!res.ok) {
      if (res.fieldErrors)
        for (const [k, v] of Object.entries(res.fieldErrors))
          setError(k as keyof VolunteerProfileInput, { message: v });
      return showError(t(`errors.${res.error}`));
    }
    if (mode === "onboarding") setDone(true);
    else {
      toast.success(t("profile.saved"));
      router.refresh();
    }
  }

  async function saveAndExit() {
    const res = await saveOnboardingDraftAction(1, getValues()).catch(
      () => null,
    );
    toast.message(
      res?.ok ? t("onboarding.saved") : t("onboarding.savedPartial"),
    );
    router.push("/dashboard");
  }

  if (done) {
    return (
      <div
        className="space-y-5 rounded-2xl border bg-card p-6 text-center sm:p-10"
        role="status"
      >
        <PartyPopper
          className="mx-auto size-14 text-accent"
          aria-hidden="true"
        />
        <h2
          ref={doneRef}
          tabIndex={-1}
          className="text-3xl font-semibold outline-none"
        >
          {t("onboarding.doneTitle")}
        </h2>
        <p className="mx-auto max-w-lg text-lg">{t("onboarding.doneBody")}</p>
        {returnTo ? (
          <Button size="lg" onClick={() => router.push(returnTo)}>
            {t("onboarding.backToRequest")}
          </Button>
        ) : (
          <Button size="lg" onClick={() => router.push("/dashboard")}>
            {t("dashboard.goToDashboard")}
          </Button>
        )}
      </div>
    );
  }

  const section = "space-y-5 rounded-2xl border bg-card p-5 sm:p-7";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-5"
    >
      {formError ? (
        <div ref={alertRef}>
          <FormAlert>{formError}</FormAlert>
        </div>
      ) : null}

      {/* 1. About you */}
      <section aria-labelledby="sec-about" className={section}>
        <h2 id="sec-about" className="font-sans text-xl font-semibold">
          {t("onboarding.steps.about.title")}
        </h2>
        <FormField
          id="full_name"
          label={t("auth.fullName")}
          error={err("full_name")}
          required
        >
          {(a) => (
            <Input {...a} autoComplete="name" {...register("full_name")} />
          )}
        </FormField>
        <FormField
          id="phone"
          label={t("onboarding.fields.phone")}
          hint={t("onboarding.fields.phoneHint")}
          error={err("phone")}
          required
        >
          {(a) => (
            <Input
              {...a}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="98765 43210"
              {...register("phone")}
            />
          )}
        </FormField>
        <ToggleRow
          label={t("onboarding.fields.whatsappSame")}
          checked={Boolean(values.whatsapp_same_as_phone)}
          onChange={(v) => setValue("whatsapp_same_as_phone", v)}
        />
        {!values.whatsapp_same_as_phone ? (
          <FormField
            id="whatsapp"
            label={t("onboarding.fields.whatsapp")}
            error={err("whatsapp")}
          >
            {(a) => (
              <Input
                {...a}
                type="tel"
                inputMode="tel"
                {...register("whatsapp")}
              />
            )}
          </FormField>
        ) : null}
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id="area"
            label={t("onboarding.fields.area")}
            hint={t("onboarding.fields.areaHint")}
            error={err("area")}
            required
          >
            {(a) => (
              <Input
                {...a}
                autoComplete="address-level3"
                {...register("area")}
              />
            )}
          </FormField>
          <FormField
            id="district_id"
            label={t("onboarding.fields.district")}
            error={err("district_id")}
            required
          >
            {(a) => (
              <NativeSelect
                {...a}
                {...register("district_id", { valueAsNumber: true })}
              >
                <option value={0}>
                  {t("onboarding.fields.selectDistrict")}
                </option>
                {reference.districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {L(d)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
        </div>
        <FormField
          id="gender"
          label={t("onboarding.fields.gender")}
          hint={t("onboarding.fields.genderHint")}
          optionalLabel={t("common.optional")}
        >
          {(a) => (
            <NativeSelect {...a} {...register("gender")}>
              <option value="">—</option>
              <option value="female">
                {t("onboarding.fields.genderFemale")}
              </option>
              <option value="male">{t("onboarding.fields.genderMale")}</option>
              <option value="other">
                {t("onboarding.fields.genderOther")}
              </option>
              <option value="prefer_not">
                {t("onboarding.fields.genderPreferNot")}
              </option>
            </NativeSelect>
          )}
        </FormField>
      </section>

      {/* 2. How you'd like to help */}
      <section aria-labelledby="sec-help" className={section}>
        <h2 id="sec-help" className="font-sans text-xl font-semibold">
          {t("onboarding.steps.help.title")}
        </h2>
        <ChoiceChips
          name="category_ids"
          selectAll={false}
          collapsible={false}
          legend={t("onboarding.fields.categories")}
          hint={t("onboarding.fields.categoriesHint")}
          error={err("category_ids")}
          value={
            values.can_help_anything
              ? [ALL, ...allCategoryIds]
              : (values.category_ids ?? [])
          }
          onChange={(next) => {
            const wasAll = Boolean(values.can_help_anything);
            const ids = next.filter((v) => v !== ALL);
            // "All" ticked → every kind; "All" unticked → none; otherwise "All" follows the ticks.
            const all =
              !wasAll && next.includes(ALL)
                ? true
                : wasAll && !next.includes(ALL)
                  ? false
                  : ids.length === allCategoryIds.length;
            setValue(
              "category_ids",
              all ? allCategoryIds : wasAll && !next.includes(ALL) ? [] : ids,
            );
            setValue("can_help_anything", all);
          }}
          options={[
            { value: ALL, label: t("onboarding.fields.allKinds") },
            ...reference.categories.map((c) => ({ value: c.id, label: L(c) })),
          ]}
        />
        <SearchMultiSelect
          name="district_ids"
          legend={`${t("onboarding.fields.helpDistricts")} (${t("common.optional")})`}
          hint={t("onboarding.fields.helpDistrictsOptionalHint")}
          searchLabel={t("onboarding.fields.searchDistricts")}
          searchPlaceholder={t("onboarding.fields.searchDistrictsPlaceholder")}
          noResults={t("onboarding.fields.noDistrictMatch")}
          removeLabel={t.raw("onboarding.fields.removeItem") as string}
          value={values.district_ids ?? []}
          onChange={(v) => setValue("district_ids", v)}
          options={reference.districts.map((d) => ({
            value: d.id,
            label: L(d),
            keywords: `${d.name_en} ${d.name_ta}`,
          }))}
        />
      </section>

      {/* 3. Languages and free days */}
      <section aria-labelledby="sec-lang" className={section}>
        <h2 id="sec-lang" className="font-sans text-xl font-semibold">
          {t("onboarding.steps.languages.title")}
        </h2>
        <ChoiceChips
          name="language_codes"
          collapsible={false}
          legend={t("onboarding.fields.languages")}
          hint={t("onboarding.fields.languagesHint")}
          error={err("language_codes")}
          value={values.language_codes ?? []}
          onChange={(v) => setValue("language_codes", v)}
          options={reference.languages.map((l) => ({
            value: l.code,
            label: L(l),
          }))}
        />
        <ToggleRow
          label={t("onboarding.fields.anyDay")}
          checked={Boolean(values.available_any_day)}
          onChange={(v) => setValue("available_any_day", v)}
        />
        {!values.available_any_day ? (
          <ChoiceChips
            name="available_weekdays"
            collapsible={false}
            legend={t("onboarding.fields.weekdays")}
            error={err("available_weekdays")}
            value={values.available_weekdays ?? []}
            onChange={(v) => setValue("available_weekdays", v)}
            options={WEEKDAYS.map((d) => ({
              value: d,
              label: t(`weekdays.d${d}`),
            }))}
          />
        ) : null}
      </section>

      {/* 4. Photo and address proof (optional) */}
      <section aria-labelledby="sec-docs" className={section}>
        <div>
          <h2 id="sec-docs" className="font-sans text-xl font-semibold">
            {t("onboarding.fields.photoProofTitle")}{" "}
            <span className="text-base font-normal text-muted-foreground">
              ({t("common.optional")})
            </span>
          </h2>
          <p className="mt-1 text-muted-foreground">
            {t("onboarding.fields.photoProofLead")}
          </p>
        </div>
        <UploadsPanel {...uploads} />
      </section>

      {/* Actions — sticky on phones so the main button is always reachable */}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col-reverse gap-2 border-t bg-background/95 px-4 pb-safe pt-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:items-center sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        {mode === "onboarding" ? (
          <Button type="button" variant="link" onClick={saveAndExit}>
            {t("onboarding.saveAndExit")}
          </Button>
        ) : null}
        <Button
          type="submit"
          size="lg"
          className="sm:ml-auto"
          loading={saving}
          loadingText={t("common.saving")}
        >
          <Check aria-hidden="true" />{" "}
          {mode === "onboarding" ? t("onboarding.finish") : t("common.save")}
        </Button>
      </div>
    </form>
  );
}
