"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, PartyPopper, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect, Textarea } from "@/components/ui/native-select";
import { ChoiceChips, ToggleRow } from "@/components/ui/choice-chips";
import { FormAlert } from "@/components/auth/auth-card";
import { saveOnboardingDraftAction, saveVolunteerProfileAction } from "@/app/(site)/onboarding/actions";
import { EDUCATION_LEVELS, STEP_SCHEMAS, SUBJECT_KEYS, type VolunteerProfileInput } from "@/lib/validation/volunteer";
import type { ReferenceData } from "@/lib/data/reference";
import { UploadsPanel, type UploadsPanelProps } from "./uploads-panel";

type Props = {
  mode: "onboarding" | "edit";
  initial: VolunteerProfileInput;
  startStep?: number;
  reference: ReferenceData;
  locale: string;
  uploads: UploadsPanelProps;
};

const STEP_KEYS = ["about", "help", "languages", "education", "extras", "review"] as const;
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const; // Monday first

export function OnboardingWizard({ mode, initial, startStep = 0, reference, locale, uploads }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [step, setStep] = React.useState(Math.min(startStep, STEP_KEYS.length - 1));
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const firstRender = React.useRef(true);

  const form = useForm<VolunteerProfileInput>({ defaultValues: initial, mode: "onSubmit" });
  const { register, setValue, getValues, setError, clearErrors, control, formState } = form;
  const values = useWatch({ control }) as VolunteerProfileInput;
  const errors = formState.errors as Record<string, { message?: string } | undefined>;
  const err = (k: string) => (errors[k]?.message ? t(`validation.${errors[k]?.message}`) : undefined);
  const L = (o: { name_en: string; name_ta: string }) => (locale === "ta" ? o.name_ta : o.name_en);

  // Move focus to the step heading on every step change (screen readers + keyboard).
  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step, done]);

  function validateStep(index: number): boolean {
    clearErrors();
    if (index >= STEP_SCHEMAS.length) return true;
    const result = STEP_SCHEMAS[index].safeParse(getValues());
    if (result.success) return true;
    for (const issue of result.error.issues) {
      const key = issue.path.join(".") as keyof VolunteerProfileInput;
      setError(key, { message: issue.message });
    }
    setFormError(t("errors.fixErrors"));
    return false;
  }

  async function goNext() {
    setFormError(null);
    if (!validateStep(step)) return;
    if (mode === "onboarding") {
      setSaving(true);
      const res = await saveOnboardingDraftAction(step + 1, getValues()).catch(() => null);
      setSaving(false);
      if (!res) return setFormError(t("errors.network"));
      if (!res.ok) return setFormError(t(`errors.${res.error}`));
    }
    setStep((s) => Math.min(s + 1, STEP_KEYS.length - 1));
  }

  async function saveAll() {
    setFormError(null);
    for (let i = 0; i < STEP_SCHEMAS.length; i++) {
      if (!validateStep(i)) {
        setStep(i);
        return;
      }
    }
    setSaving(true);
    const res = await saveVolunteerProfileAction(getValues()).catch(() => null);
    setSaving(false);
    if (!res) return setFormError(t("errors.network"));
    if (!res.ok) {
      if (res.fieldErrors) {
        for (const [k, v] of Object.entries(res.fieldErrors)) setError(k as keyof VolunteerProfileInput, { message: v });
      }
      return setFormError(t(`errors.${res.error}`));
    }
    if (mode === "onboarding") {
      setDone(true);
    } else {
      toast.success(t("profile.saved"));
      router.refresh();
    }
  }

  async function saveAndExit() {
    const res = await saveOnboardingDraftAction(step, getValues()).catch(() => null);
    if (res?.ok) {
      toast.success(t("onboarding.saved"));
      router.push("/dashboard");
    } else {
      // Current step may be incomplete — still let them leave; earlier steps are saved.
      toast.message(t("onboarding.savedPartial"));
      router.push("/dashboard");
    }
  }

  if (done) {
    return (
      <div className="space-y-5 rounded-2xl border bg-card p-6 text-center sm:p-10" role="status">
        <PartyPopper className="mx-auto size-14 text-accent" aria-hidden="true" />
        <h2 ref={headingRef} tabIndex={-1} className="text-3xl font-semibold outline-none">
          {t("onboarding.doneTitle")}
        </h2>
        <p className="mx-auto max-w-lg text-lg">{t("onboarding.doneBody")}</p>
        <Button size="lg" onClick={() => router.push("/dashboard")}>
          {t("dashboard.goToDashboard")}
        </Button>
      </div>
    );
  }

  const stepKey = STEP_KEYS[step];
  const total = STEP_KEYS.length;
  const helpDistrictSet = new Set(values.district_ids ?? []);
  const townOptions = reference.locations.filter(
    (l) => helpDistrictSet.has(l.district_id) || l.district_id === Number(values.district_id),
  );

  return (
    <div className="space-y-6">
      {/* Progress */}
      <div>
        <p className="text-sm font-semibold text-muted-foreground">{t("onboarding.stepOf", { current: step + 1, total })}</p>
        <div
          className="mt-2 h-2.5 overflow-hidden rounded-full bg-secondary"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={step + 1}
          aria-label={t("onboarding.progress")}
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / total) * 100}%` }} />
        </div>
        <ol className="mt-3 hidden gap-2 sm:flex" aria-label={t("onboarding.progress")}>
          {STEP_KEYS.map((k, i) => (
            <li key={k} className="flex-1">
              <button
                type="button"
                disabled={mode === "onboarding" && i > step}
                onClick={() => setStep(i)}
                aria-current={i === step ? "step" : undefined}
                className="w-full truncate rounded-md px-1 py-1 text-left text-xs font-medium text-muted-foreground enabled:hover:text-foreground aria-[current=step]:text-primary"
              >
                {i < step ? "✓ " : ""}
                {t(`onboarding.steps.${k}.title`)}
              </button>
            </li>
          ))}
        </ol>
      </div>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step === total - 1) void saveAll();
          else void goNext();
        }}
        className="space-y-6 rounded-2xl border bg-card p-5 sm:p-8"
      >
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none sm:text-3xl">
            {t(`onboarding.steps.${stepKey}.title`)}
          </h2>
          <p className="mt-1.5 text-muted-foreground">{t(`onboarding.steps.${stepKey}.lead`)}</p>
        </div>

        {formError ? <FormAlert>{formError}</FormAlert> : null}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stepKey}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {stepKey === "about" ? (
              <>
                <FormField id="full_name" label={t("auth.fullName")} error={err("full_name")} required>
                  {(a) => <Input {...a} autoComplete="name" {...register("full_name")} />}
                </FormField>
                <FormField id="phone" label={t("onboarding.fields.phone")} hint={t("onboarding.fields.phoneHint")} error={err("phone")} required>
                  {(a) => <Input {...a} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" {...register("phone")} />}
                </FormField>
                <ToggleRow
                  label={t("onboarding.fields.whatsappSame")}
                  checked={Boolean(values.whatsapp_same_as_phone)}
                  onChange={(v) => setValue("whatsapp_same_as_phone", v)}
                />
                {!values.whatsapp_same_as_phone ? (
                  <FormField id="whatsapp" label={t("onboarding.fields.whatsapp")} error={err("whatsapp")}>
                    {(a) => <Input {...a} type="tel" inputMode="tel" {...register("whatsapp")} />}
                  </FormField>
                ) : null}
                <FormField id="area" label={t("onboarding.fields.area")} hint={t("onboarding.fields.areaHint")} error={err("area")} required>
                  {(a) => <Input {...a} autoComplete="address-level3" {...register("area")} />}
                </FormField>
                <FormField id="district_id" label={t("onboarding.fields.district")} error={err("district_id")} required>
                  {(a) => (
                    <NativeSelect {...a} {...register("district_id", { valueAsNumber: true })}>
                      <option value={0}>{t("onboarding.fields.selectDistrict")}</option>
                      {reference.districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {L(d)}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </FormField>
                <FormField id="gender" label={t("onboarding.fields.gender")} hint={t("onboarding.fields.genderHint")} optionalLabel={t("common.optional")}>
                  {(a) => (
                    <NativeSelect {...a} {...register("gender")}>
                      <option value="">—</option>
                      <option value="female">{t("onboarding.fields.genderFemale")}</option>
                      <option value="male">{t("onboarding.fields.genderMale")}</option>
                      <option value="other">{t("onboarding.fields.genderOther")}</option>
                      <option value="prefer_not">{t("onboarding.fields.genderPreferNot")}</option>
                    </NativeSelect>
                  )}
                </FormField>
              </>
            ) : null}

            {stepKey === "help" ? (
              <>
                <ToggleRow
                  label={t("onboarding.fields.canHelpAnything")}
                  description={t("onboarding.fields.canHelpAnythingHint")}
                  checked={Boolean(values.can_help_anything)}
                  onChange={(v) => setValue("can_help_anything", v)}
                />
                <ChoiceChips
                  name="category_ids"
                  layout="cards"
                  legend={t("onboarding.fields.categories")}
                  hint={t("onboarding.fields.categoriesHint")}
                  error={err("category_ids")}
                  value={values.category_ids ?? []}
                  onChange={(v) => setValue("category_ids", v)}
                  options={reference.categories.map((c) => ({
                    value: c.id,
                    label: L(c),
                    description: (locale === "ta" ? c.description_ta : c.description_en) ?? undefined,
                  }))}
                />
                <ChoiceChips
                  name="district_ids"
                  legend={t("onboarding.fields.helpDistricts")}
                  hint={t("onboarding.fields.helpDistrictsHint")}
                  error={err("district_ids")}
                  value={values.district_ids ?? []}
                  onChange={(v) => setValue("district_ids", v)}
                  options={reference.districts.map((d) => ({ value: d.id, label: L(d) }))}
                />
                {townOptions.length > 0 ? (
                  <ChoiceChips
                    name="location_ids"
                    legend={t("onboarding.fields.helpTowns")}
                    hint={t("onboarding.fields.helpTownsHint")}
                    value={values.location_ids ?? []}
                    onChange={(v) => setValue("location_ids", v)}
                    options={townOptions.map((l) => ({ value: l.id, label: L(l) }))}
                  />
                ) : null}
              </>
            ) : null}

            {stepKey === "languages" ? (
              <>
                <ChoiceChips
                  name="language_codes"
                  legend={t("onboarding.fields.languages")}
                  hint={t("onboarding.fields.languagesHint")}
                  error={err("language_codes")}
                  value={values.language_codes ?? []}
                  onChange={(v) => setValue("language_codes", v)}
                  options={reference.languages.map((l) => ({ value: l.code, label: L(l) }))}
                />
                <ToggleRow
                  label={t("onboarding.fields.anyDay")}
                  checked={Boolean(values.available_any_day)}
                  onChange={(v) => setValue("available_any_day", v)}
                />
                {!values.available_any_day ? (
                  <ChoiceChips
                    name="available_weekdays"
                    legend={t("onboarding.fields.weekdays")}
                    error={err("available_weekdays")}
                    value={values.available_weekdays ?? []}
                    onChange={(v) => setValue("available_weekdays", v)}
                    options={WEEKDAYS.map((d) => ({ value: d, label: t(`weekdays.d${d}`) }))}
                  />
                ) : null}
              </>
            ) : null}

            {stepKey === "education" ? (
              <>
                <FormField id="highest_education" label={t("onboarding.fields.education")} optionalLabel={t("common.optional")}>
                  {(a) => (
                    <NativeSelect {...a} {...register("highest_education")}>
                      <option value="">—</option>
                      {EDUCATION_LEVELS.map((e) => (
                        <option key={e} value={e}>
                          {t(`education.${e}`)}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </FormField>
                <ChoiceChips
                  name="subjects"
                  legend={t("onboarding.fields.subjects")}
                  hint={t("onboarding.fields.subjectsHint")}
                  value={values.subjects ?? []}
                  onChange={(v) => setValue("subjects", v)}
                  options={[
                    ...SUBJECT_KEYS.map((s) => ({ value: s as string, label: t(`subjects.${s}`) })),
                    ...(values.subjects ?? [])
                      .filter((s) => !(SUBJECT_KEYS as readonly string[]).includes(s))
                      .map((s) => ({ value: s, label: s })),
                  ]}
                />
                <AddSubject onAdd={(s) => setValue("subjects", Array.from(new Set([...(values.subjects ?? []), s])))} />
              </>
            ) : null}

            {stepKey === "extras" ? (
              <>
                <fieldset className="space-y-4">
                  <legend className="text-base font-semibold">{t("onboarding.fields.emergencyTitle")}</legend>
                  <p className="text-sm text-muted-foreground">{t("onboarding.fields.emergencyHint")}</p>
                  <FormField id="emergency_contact_name" label={t("onboarding.fields.emergencyName")} optionalLabel={t("common.optional")}>
                    {(a) => <Input {...a} {...register("emergency_contact_name")} />}
                  </FormField>
                  <FormField
                    id="emergency_contact_phone"
                    label={t("onboarding.fields.emergencyPhone")}
                    optionalLabel={t("common.optional")}
                    error={err("emergency_contact_phone")}
                  >
                    {(a) => <Input {...a} type="tel" inputMode="tel" {...register("emergency_contact_phone")} />}
                  </FormField>
                </fieldset>
                <FormField id="bio" label={t("onboarding.fields.bio")} hint={t("onboarding.fields.bioHint")} optionalLabel={t("common.optional")} error={err("bio")}>
                  {(a) => <Textarea {...a} maxLength={600} {...register("bio")} />}
                </FormField>
                <UploadsPanel {...uploads} />
                <fieldset className="space-y-3">
                  <legend className="text-base font-semibold">{t("onboarding.fields.privacyTitle")}</legend>
                  <ToggleRow
                    label={t("onboarding.fields.showPhoto")}
                    checked={Boolean(values.show_photo_publicly)}
                    onChange={(v) => setValue("show_photo_publicly", v)}
                  />
                  <ToggleRow
                    label={t("onboarding.fields.showArea")}
                    checked={Boolean(values.show_area_publicly)}
                    onChange={(v) => setValue("show_area_publicly", v)}
                  />
                </fieldset>
              </>
            ) : null}

            {stepKey === "review" ? <Review values={values} reference={reference} locale={locale} onEdit={setStep} /> : null}
          </motion.div>
        </AnimatePresence>

        {/* Actions — sticky on phones so the primary action is always reachable */}
        <div className="sticky bottom-0 -mx-5 flex flex-col-reverse gap-2 border-t bg-card px-5 pb-safe pt-4 sm:static sm:mx-0 sm:flex-row sm:items-center sm:border-0 sm:p-0">
          {step > 0 ? (
            <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft aria-hidden="true" /> {t("common.back")}
            </Button>
          ) : null}
          {mode === "onboarding" && step < total - 1 ? (
            <Button type="button" variant="link" className="sm:ml-auto" onClick={saveAndExit}>
              {t("onboarding.saveAndExit")}
            </Button>
          ) : null}
          {mode === "edit" && step < total - 1 ? (
            <Button type="button" variant="outline" className="sm:ml-auto" onClick={saveAll} loading={saving}>
              <Check aria-hidden="true" /> {t("common.save")}
            </Button>
          ) : null}
          <Button
            type="submit"
            size="lg"
            className={step === total - 1 ? "sm:ml-auto" : undefined}
            loading={saving}
            loadingText={t("common.saving")}
          >
            {step === total - 1 ? (
              <>
                <Check aria-hidden="true" /> {mode === "onboarding" ? t("onboarding.finish") : t("common.save")}
              </>
            ) : (
              <>
                {mode === "edit" ? t("common.continue") : t("onboarding.next")} <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

function AddSubject({ onAdd }: { onAdd: (s: string) => void }) {
  const t = useTranslations("onboarding.fields");
  const [value, setValue] = React.useState("");
  const add = () => {
    const v = value.trim();
    if (v.length > 0 && v.length <= 60) onAdd(v);
    setValue("");
  };
  return (
    <div className="flex gap-2">
      <label htmlFor="add-subject" className="sr-only">
        {t("addSubject")}
      </label>
      <Input
        id="add-subject"
        value={value}
        maxLength={60}
        placeholder={t("addSubjectPlaceholder")}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          }
        }}
      />
      <Button type="button" variant="outline" onClick={add}>
        {t("addSubject")}
      </Button>
    </div>
  );
}

function Review({
  values,
  reference,
  locale,
  onEdit,
}: {
  values: VolunteerProfileInput;
  reference: ReferenceData;
  locale: string;
  onEdit: (step: number) => void;
}) {
  const t = useTranslations();
  const L = (o: { name_en: string; name_ta: string }) => (locale === "ta" ? o.name_ta : o.name_en);
  const none = t("onboarding.review.notProvided");
  const join = (arr: string[]) => (arr.length ? arr.join(", ") : none);
  const district = reference.districts.find((d) => d.id === Number(values.district_id));

  const sections: Array<{ step: number; title: string; rows: Array<[string, string]> }> = [
    {
      step: 0,
      title: t("onboarding.steps.about.title"),
      rows: [
        [t("auth.fullName"), values.full_name || none],
        [t("onboarding.fields.phone"), values.phone || none],
        [t("onboarding.fields.area"), [values.area, district ? L(district) : ""].filter(Boolean).join(", ") || none],
      ],
    },
    {
      step: 1,
      title: t("onboarding.steps.help.title"),
      rows: [
        [
          t("onboarding.fields.categories"),
          values.can_help_anything
            ? t("onboarding.fields.canHelpAnything")
            : join(reference.categories.filter((c) => values.category_ids?.includes(c.id)).map(L)),
        ],
        [
          t("onboarding.fields.helpDistricts"),
          join([
            ...reference.districts.filter((d) => values.district_ids?.includes(d.id)).map(L),
            ...reference.locations.filter((l) => values.location_ids?.includes(l.id)).map(L),
          ]),
        ],
      ],
    },
    {
      step: 2,
      title: t("onboarding.steps.languages.title"),
      rows: [
        [t("onboarding.fields.languages"), join(reference.languages.filter((l) => values.language_codes?.includes(l.code)).map(L))],
        [
          t("onboarding.fields.weekdays"),
          values.available_any_day
            ? t("onboarding.fields.anyDay")
            : join((values.available_weekdays ?? []).map((d) => t(`weekdays.d${d}`))),
        ],
      ],
    },
    {
      step: 3,
      title: t("onboarding.steps.education.title"),
      rows: [
        [t("onboarding.fields.education"), values.highest_education ? t(`education.${values.highest_education}`) : none],
        [
          t("onboarding.fields.subjects"),
          join(
            (values.subjects ?? []).map((s) =>
              (SUBJECT_KEYS as readonly string[]).includes(s) ? t(`subjects.${s}`) : s,
            ),
          ),
        ],
      ],
    },
    {
      step: 4,
      title: t("onboarding.steps.extras.title"),
      rows: [
        [
          t("onboarding.fields.emergencyTitle"),
          [values.emergency_contact_name, values.emergency_contact_phone].filter(Boolean).join(" · ") || none,
        ],
      ],
    },
  ];

  return (
    <div className="space-y-4">
      {sections.map((s) => (
        <section key={s.step} className="rounded-xl border p-4" aria-labelledby={`review-${s.step}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 id={`review-${s.step}`} className="font-sans text-lg font-semibold">
              {s.title}
            </h3>
            <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(s.step)}>
              <Pencil aria-hidden="true" /> {t("onboarding.review.edit")}
            </Button>
          </div>
          <dl className="mt-2 space-y-2">
            {s.rows.map(([k, v]) => (
              <div key={k} className="grid gap-0.5 sm:grid-cols-[12rem_1fr]">
                <dt className="text-sm font-semibold text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
