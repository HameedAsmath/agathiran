"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { AlertTriangle, CalendarPlus, CopyPlus, Lock, Plus, Repeat, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { saveRequestAction, similarRequestsAction, type ExtractResult } from "@/app/(site)/admin/requests/actions";
import {
  DYNAMIC_FIELDS,
  emptyRequestDate,
  requestFormSchema,
  SERVICE_MODES,
  URGENCIES,
  type DynamicField,
  type RequestFormInput,
} from "@/lib/validation/request";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect, Textarea } from "@/components/ui/native-select";
import { ToggleRow } from "@/components/ui/choice-chips";
import { FormAlert } from "@/components/auth/auth-card";
import { CategoryIcon } from "@/components/brand/category-icon";
import { ImportPanel } from "./import-panel";
import { cn } from "@/lib/utils";

export type EditorCategory = {
  id: number;
  key: string;
  name_en: string;
  name_ta: string;
  form_fields: string[];
  default_bring_en: string | null;
  default_bring_ta: string | null;
};

type Props = {
  initial: RequestFormInput;
  categories: EditorCategory[];
  districts: Array<{ id: number; name_en: string; name_ta: string }>;
  locations: Array<{ id: number; district_id: number; name_en: string; name_ta: string }>;
  languages: Array<{ code: string; name_en: string; name_ta: string }>;
  locale: string;
  canSeePrivate: boolean;
};

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function RequestEditor({ initial, categories, districts, locations, languages, locale, canSeePrivate }: Props) {
  const t = useTranslations("requestForm");
  const tv = useTranslations("validation");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const router = useRouter();
  const L = (o: { name_en: string; name_ta: string }) => (locale === "ta" ? o.name_ta : o.name_en);

  const form = useForm<RequestFormInput>({ defaultValues: initial });
  const { register, control, setValue, getValues, setError, clearErrors, formState, reset } = form;
  const dates = useFieldArray({ control, name: "dates" });
  const values = useWatch({ control }) as RequestFormInput;
  // Shown faintly in each day's "Volunteers needed" box: what blank means.
  const usualVolunteers = Number(values.volunteers_needed) || 0;
  const errors = formState.errors as Record<string, { message?: string } | undefined> & {
    dates?: Array<Record<string, { message?: string }>>;
  };
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [importNote, setImportNote] = React.useState<{ source: "ai" | "rules"; notice?: string; missing: string[] } | null>(null);
  const [similar, setSimilar] = React.useState<Array<{ id: string; title: string; status: string; first_date: string | null }>>([]);
  const [repeatWeeks, setRepeatWeeks] = React.useState(4);

  const category = categories.find((c) => c.id === Number(values.category_id));
  const showField = (f: DynamicField) => Boolean(category?.form_fields.includes(f));
  const err = (k: string) => (errors[k]?.message ? tv(errors[k]!.message!) : undefined);
  const dateErr = (i: number, k: string) => {
    const m = errors.dates?.[i]?.[k]?.message;
    return m ? tv(m) : undefined;
  };

  // Debounced duplicate check (title + category + first date).
  const firstDate = values.dates?.map((d) => d.on_date).filter(Boolean).sort()[0] ?? null;
  React.useEffect(() => {
    const title = values.title ?? "";
    const cat = Number(values.category_id);
    if (title.trim().length < 5 || !cat) return;
    const timer = setTimeout(() => {
      similarRequestsAction(title, cat, firstDate, values.id || null)
        .then(setSimilar)
        .catch(() => setSimilar([]));
    }, 700);
    return () => clearTimeout(timer);
  }, [values.title, values.category_id, firstDate, values.id]);

  function chooseCategory(id: number) {
    setValue("category_id", id);
    const c = categories.find((x) => x.id === id);
    // Pre-fill "what to bring" only if the admin hasn't typed anything.
    if (c && !getValues("what_to_bring")) setValue("what_to_bring", (locale === "ta" ? c.default_bring_ta : c.default_bring_en) ?? "");
  }

  function applyExtraction(r: ExtractResult, sourceText: string, via: "whatsapp_text" | "voice" | "document") {
    const x = r.data;
    const cat = categories.find((c) => c.key === x.category_key);
    const district = districts.find((d) => d.name_en.toLowerCase() === (x.district_name ?? x.city ?? "").toLowerCase());
    const current = getValues();
    const pick = <T,>(v: T | null | undefined, fallback: T) => (v === null || v === undefined || v === "" ? fallback : v);
    reset({
      ...current,
      created_via: current.id ? current.created_via : via,
      category_id: cat?.id ?? current.category_id,
      title: pick(x.title, current.title),
      description: pick(x.description, current.description),
      class_course: pick(x.class_course, current.class_course),
      exam_name: pick(x.exam_name, current.exam_name),
      exam_type: pick(x.exam_type, current.exam_type),
      writing_language: pick(x.writing_language, current.writing_language),
      district_id: district?.id ?? current.district_id,
      city: pick(x.city, current.city),
      area: pick(x.area, current.area),
      place_name: pick(x.place_name, current.place_name),
      full_address: pick(x.full_address, current.full_address),
      default_start_time: pick(x.start_time, current.default_start_time),
      default_end_time: pick(x.end_time, current.default_end_time),
      default_arrival_time: pick(x.arrival_time, current.default_arrival_time),
      volunteers_needed: pick(x.volunteers_needed, current.volunteers_needed),
      preferred_gender: pick(x.preferred_gender, current.preferred_gender),
      urgency: x.urgent ? "urgent" : current.urgency,
      travel_from: pick(x.travel_from, current.travel_from),
      travel_to: pick(x.travel_to, current.travel_to),
      travel_mode: pick(x.travel_mode, current.travel_mode),
      what_to_bring: current.what_to_bring || ((locale === "ta" ? cat?.default_bring_ta : cat?.default_bring_en) ?? ""),
      private: {
        ...current.private!,
        contact_name: pick(x.contact_name, current.private?.contact_name ?? ""),
        contact_phone: pick(x.contact_phone, current.private?.contact_phone ?? ""),
        disability_notes: pick(x.beneficiary_notes, current.private?.disability_notes ?? ""),
        source_text: sourceText.slice(0, 8000),
      },
      dates: x.dates.length
        ? x.dates.map((d) => ({
            ...emptyRequestDate(d.on_date),
            subject: d.subject ?? "",
            writing_language: d.writing_language ?? "",
            start_time: d.start_time && d.start_time !== x.start_time ? d.start_time : "",
            end_time: d.end_time ?? "",
            volunteers_needed: d.volunteers_needed ?? "",
          }))
        : current.dates,
    });
    setImportNote({ source: r.source, notice: r.notice, missing: x.missing });
    toast.success(t("import.filled"));
  }

  function addDate() {
    const last = getValues("dates")?.at(-1)?.on_date;
    dates.append(emptyRequestDate(last ? addDays(last, 1) : ""));
  }

  function repeatWeekly() {
    const list = getValues("dates") ?? [];
    const base = list.at(-1);
    if (!base?.on_date) return toast.error(t("repeatNeedsDate"));
    for (let i = 1; i <= repeatWeeks; i++) dates.append({ ...base, id: "", on_date: addDays(base.on_date, 7 * i) });
  }

  async function onSubmit() {
    setFormError(null);
    clearErrors();
    const parsed = requestFormSchema.safeParse(getValues());
    if (!parsed.success) {
      for (const issue of parsed.error.issues) setError(issue.path.join(".") as keyof RequestFormInput, { message: issue.message });
      setFormError(te("fixErrors"));
      return;
    }
    setSaving(true);
    const res = await saveRequestAction(getValues()).catch(() => null);
    setSaving(false);
    if (!res) return setFormError(te("network"));
    if (!res.ok) {
      for (const [k, v] of Object.entries(res.fieldErrors ?? {})) setError(k as keyof RequestFormInput, { message: v });
      return setFormError(te(res.error));
    }
    toast.success(t("saved"));
    router.push(`/admin/requests/${res.data!.id}`);
    router.refresh();
  }

  const townOptions = locations.filter((l) => l.district_id === Number(values.district_id));

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit();
      }}
      className="space-y-6"
    >
      {!values.id ? <ImportPanel onExtracted={applyExtraction} /> : null}

      {importNote ? (
        <FormAlert tone={importNote.missing.length ? "info" : "success"}>
          <p>{importNote.source === "ai" ? t("import.fromAi") : t("import.fromRules")}</p>
          {importNote.notice ? <p className="mt-1 text-sm">{t(`import.notice.${importNote.notice}`)}</p> : null}
          {importNote.missing.length ? <p className="mt-1 text-sm">{t("import.missing", { items: importNote.missing.join(", ") })}</p> : null}
        </FormAlert>
      ) : null}

      {formError ? <FormAlert>{formError}</FormAlert> : null}

      {/* ---------------- Basics ---------------- */}
      <Section title={t("sections.basics")}>
        <fieldset>
          <legend className="font-semibold">{t("category")}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((c) => {
              const on = Number(values.category_id) === c.id;
              return (
                <label
                  key={c.id}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring",
                    on ? "border-primary bg-primary-soft" : "border-input bg-card hover:bg-secondary",
                  )}
                >
                  <input type="radio" name="category" className="sr-only" checked={on} onChange={() => chooseCategory(c.id)} />
                  <CategoryIcon categoryKey={c.key} className="size-5 text-primary" />
                  <span className="font-medium">{L(c)}</span>
                </label>
              );
            })}
          </div>
          {err("category_id") ? <p role="alert" className="mt-1 text-sm font-medium text-destructive">{err("category_id")}</p> : null}
        </fieldset>
        <FormField id="title" label={t("title")} hint={t("titleHint")} error={err("title")} required>
          {(a) => <Input {...a} maxLength={160} {...register("title")} />}
        </FormField>
        {similar.length ? (
          <div role="status" className="rounded-xl border border-warning/50 bg-warning/10 p-4">
            <p className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="size-5 text-warning" aria-hidden="true" /> {t("similarTitle")}
            </p>
            <ul className="mt-2 space-y-1">
              {similar.map((s) => (
                <li key={s.id}>
                  <Link href={`/admin/requests/${s.id}`} target="_blank" className="text-primary underline underline-offset-4">
                    {s.title}
                  </Link>{" "}
                  <span className="text-sm text-muted-foreground">· {s.first_date ?? "—"}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <FormField id="description" label={t("description")} hint={t("descriptionHint")} optionalLabel={tc("optional")} error={err("description")}>
          {(a) => <Textarea {...a} rows={3} maxLength={4000} {...register("description")} />}
        </FormField>
        <FormField id="content_language" label={t("contentLanguage")}>
          {(a) => (
            <NativeSelect {...a} {...register("content_language")}>
              <option value="en">English</option>
              <option value="ta">தமிழ்</option>
              <option value="mixed">{t("mixed")}</option>
            </NativeSelect>
          )}
        </FormField>
      </Section>

      {/* ---------------- Dates ---------------- */}
      <Section title={t("sections.dates")} lead={t("datesLead")}>
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField id="default_start_time" label={t("startTime")} error={err("default_start_time")}>
            {(a) => <Input {...a} type="time" {...register("default_start_time")} />}
          </FormField>
          <FormField id="default_end_time" label={t("endTime")} error={err("default_end_time")}>
            {(a) => <Input {...a} type="time" {...register("default_end_time")} />}
          </FormField>
          <FormField id="default_arrival_time" label={t("arrivalTime")}>
            {(a) => <Input {...a} type="time" {...register("default_arrival_time")} />}
          </FormField>
          {showField("gate_close_time") ? (
            <FormField id="default_gate_close_time" label={t("gateCloseTime")}>
              {(a) => <Input {...a} type="time" {...register("default_gate_close_time")} />}
            </FormField>
          ) : null}
        </div>

        {dates.fields.length === 0 ? <p className="rounded-xl border border-dashed p-4 text-center text-muted-foreground">{t("noDates")}</p> : null}
        <ol className="space-y-3">
          {dates.fields.map((f, i) => (
            <li key={f.id} className="rounded-xl border bg-background p-4">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{t("dayN", { n: i + 1 })}</p>
                  <p className="text-sm text-muted-foreground">{t("dayBlankHint")}</p>
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={() => dates.remove(i)} aria-label={t("removeDay", { n: i + 1 })}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <FormField id={`dates.${i}.on_date`} label={t("date")} error={dateErr(i, "on_date")} required>
                  {(a) => <Input {...a} type="date" {...register(`dates.${i}.on_date`)} />}
                </FormField>
                <FormField id={`dates.${i}.subject`} label={t("subjectOrTask")} optionalLabel={tc("optional")}>
                  {(a) => <Input {...a} maxLength={120} {...register(`dates.${i}.subject`)} />}
                </FormField>
                <FormField id={`dates.${i}.start_time`} label={t("startOverride")} error={dateErr(i, "start_time")}>
                  {(a) => <Input {...a} type="time" {...register(`dates.${i}.start_time`)} />}
                </FormField>
                <FormField id={`dates.${i}.end_time`} label={t("endOverride")} error={dateErr(i, "end_time")}>
                  {(a) => <Input {...a} type="time" {...register(`dates.${i}.end_time`)} />}
                </FormField>
                {showField("writing_language") ? (
                  <FormField id={`dates.${i}.writing_language`} label={t("dayLanguage")}>
                    {(a) => (
                      <NativeSelect {...a} {...register(`dates.${i}.writing_language`)}>
                        <option value="">{t("sameAsRequest")}</option>
                        {languages.map((l) => (
                          <option key={l.code} value={l.code}>
                            {L(l)}
                          </option>
                        ))}
                      </NativeSelect>
                    )}
                  </FormField>
                ) : null}
                <FormField id={`dates.${i}.volunteers_needed`} label={t("volunteersThisDay")}>
                  {(a) => (
                    <Input
                      {...a}
                      type="number"
                      min={1}
                      max={200}
                      inputMode="numeric"
                      placeholder={usualVolunteers ? String(usualVolunteers) : undefined}
                      {...register(`dates.${i}.volunteers_needed`)}
                    />
                  )}
                </FormField>
                <FormField id={`dates.${i}.note`} label={t("dayNote")} optionalLabel={tc("optional")} className="sm:col-span-2">
                  {(a) => <Input {...a} maxLength={500} {...register(`dates.${i}.note`)} />}
                </FormField>
              </div>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-end gap-2">
          <Button type="button" variant="outline" onClick={addDate}>
            <CalendarPlus aria-hidden="true" /> {t("addDate")}
          </Button>
          {dates.fields.length ? (
            <Button type="button" variant="outline" onClick={() => {
                const last = getValues(`dates.${dates.fields.length - 1}`);
                if (last) dates.append({ ...last, id: "", on_date: last.on_date ?? "" });
              }}>
              <CopyPlus aria-hidden="true" /> {t("copyLastDay")}
            </Button>
          ) : null}
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="repeat-weeks" className="text-sm font-semibold">
                {t("weeks")}
              </label>
              <Input id="repeat-weeks" type="number" min={1} max={20} className="w-24" value={repeatWeeks} onChange={(e) => setRepeatWeeks(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} />
            </div>
            <Button type="button" variant="outline" onClick={repeatWeekly}>
              <Repeat aria-hidden="true" /> {t("repeatWeekly")}
            </Button>
          </div>
        </div>
        <FormField id="time_notes" label={t("timeNotes")} optionalLabel={tc("optional")}>
          {(a) => <Input {...a} maxLength={500} {...register("time_notes")} />}
        </FormField>
      </Section>

      {/* ---------------- Place ---------------- */}
      <Section title={t("sections.place")}>
        <FormField id="service_mode" label={t("serviceMode")}>
          {(a) => (
            <NativeSelect {...a} {...register("service_mode")}>
              {SERVICE_MODES.map((m) => (
                <option key={m} value={m}>
                  {t(`mode.${m}`)}
                </option>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="district_id" label={t("district")} error={err("district_id")}>
            {(a) => (
              <NativeSelect {...a} {...register("district_id")}>
                <option value="">—</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {L(d)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField id="location_id" label={t("town")} optionalLabel={tc("optional")}>
            {(a) => (
              <NativeSelect {...a} {...register("location_id")} disabled={townOptions.length === 0}>
                <option value="">—</option>
                {townOptions.map((l) => (
                  <option key={l.id} value={l.id}>
                    {L(l)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField id="place_name" label={t("placeName")} hint={t("placeNameHint")}>
            {(a) => <Input {...a} maxLength={200} {...register("place_name")} />}
          </FormField>
          <FormField id="city" label={t("city")}>
            {(a) => <Input {...a} maxLength={120} {...register("city")} />}
          </FormField>
          <FormField id="area" label={t("area")} optionalLabel={tc("optional")}>
            {(a) => <Input {...a} maxLength={120} {...register("area")} />}
          </FormField>
          <FormField id="maps_url" label={t("mapsUrl")} optionalLabel={tc("optional")} error={err("maps_url")}>
            {(a) => <Input {...a} type="url" inputMode="url" placeholder="https://maps.app.goo.gl/…" {...register("maps_url")} />}
          </FormField>
        </div>
        <FormField id="full_address" label={t("fullAddress")} optionalLabel={tc("optional")}>
          {(a) => <Textarea {...a} rows={2} maxLength={500} {...register("full_address")} />}
        </FormField>
      </Section>

      {/* ---------------- Category-specific ---------------- */}
      {category && DYNAMIC_FIELDS.some((f) => f !== "gate_close_time" && f !== "writing_language" && showField(f)) ? (
        <Section title={t("sections.specific", { category: L(category) })}>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["class_course", "exam_name", "exam_type", "subject", "pages_or_material", "travel_from", "travel_to", "travel_mode"] as const)
              .filter(showField)
              .map((f) => (
                <FormField key={f} id={f} label={t(`fields.${f}`)} optionalLabel={tc("optional")}>
                  {(a) => <Input {...a} maxLength={200} {...register(f)} />}
                </FormField>
              ))}
            {showField("writing_language") ? (
              <FormField id="writing_language" label={t("writingLanguage")}>
                {(a) => (
                  <NativeSelect {...a} {...register("writing_language")}>
                    <option value="">—</option>
                    {languages.map((l) => (
                      <option key={l.code} value={l.code}>
                        {L(l)}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
            ) : null}
          </div>
          {showField("exam_rules") ? (
            <FormField id="exam_rules" label={t("fields.exam_rules")} hint={t("examRulesHint")} optionalLabel={tc("optional")}>
              {(a) => <Textarea {...a} rows={2} maxLength={1000} {...register("exam_rules")} />}
            </FormField>
          ) : null}
        </Section>
      ) : null}

      {/* ---------------- Volunteers ---------------- */}
      <Section title={t("sections.volunteers")}>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField id="volunteers_needed" label={t("volunteersNeeded")} error={err("volunteers_needed")} required>
            {(a) => <Input {...a} type="number" min={1} max={200} inputMode="numeric" {...register("volunteers_needed")} />}
          </FormField>
          <FormField id="preferred_gender" label={t("preferredGender")}>
            {(a) => (
              <NativeSelect {...a} {...register("preferred_gender")}>
                <option value="any">{t("genderAny")}</option>
                <option value="female">{t("genderFemale")}</option>
                <option value="male">{t("genderMale")}</option>
              </NativeSelect>
            )}
          </FormField>
          <FormField id="urgency" label={t("urgency")}>
            {(a) => (
              <NativeSelect {...a} {...register("urgency")}>
                {URGENCIES.map((u) => (
                  <option key={u} value={u}>
                    {t(`urgencyLevel.${u}`)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
        </div>
        <ToggleRow label={t("trustedOnly")} description={t("trustedOnlyHint")} checked={Boolean(values.trusted_only)} onChange={(v) => setValue("trusted_only", v)} />
        <FormField id="what_to_bring" label={t("whatToBring")}>
          {(a) => <Textarea {...a} rows={2} maxLength={500} {...register("what_to_bring")} />}
        </FormField>
        <FormField id="public_note" label={t("publicNote")} hint={t("publicNoteHint")} optionalLabel={tc("optional")}>
          {(a) => <Textarea {...a} rows={2} maxLength={1000} {...register("public_note")} />}
        </FormField>
        <FormField id="special_instructions" label={t("specialInstructions")} hint={t("specialInstructionsHint")} optionalLabel={tc("optional")}>
          {(a) => <Textarea {...a} rows={2} maxLength={1000} {...register("special_instructions")} />}
        </FormField>
      </Section>

      {/* ---------------- Private ---------------- */}
      <Section title={t("sections.private")} lead={t("privateLead")} icon={<Lock className="size-5 text-primary" aria-hidden="true" />}>
        {canSeePrivate || !values.id ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="private.beneficiary_name" label={t("beneficiaryName")} optionalLabel={tc("optional")}>
                {(a) => <Input {...a} maxLength={120} {...register("private.beneficiary_name")} />}
              </FormField>
              <FormField id="private.beneficiary_gender" label={t("beneficiaryGender")} optionalLabel={tc("optional")}>
                {(a) => (
                  <NativeSelect {...a} {...register("private.beneficiary_gender")}>
                    <option value="">—</option>
                    <option value="female">{t("genderFemale")}</option>
                    <option value="male">{t("genderMale")}</option>
                    <option value="other">{t("genderOther")}</option>
                  </NativeSelect>
                )}
              </FormField>
              <FormField id="private.contact_name" label={t("contactName")} optionalLabel={tc("optional")}>
                {(a) => <Input {...a} maxLength={120} {...register("private.contact_name")} />}
              </FormField>
              <FormField id="private.contact_phone" label={t("contactPhone")} optionalLabel={tc("optional")} error={err("private.contact_phone")}>
                {(a) => <Input {...a} type="tel" inputMode="tel" {...register("private.contact_phone")} />}
              </FormField>
              <FormField id="private.contact_relationship" label={t("relationship")} optionalLabel={tc("optional")}>
                {(a) => <Input {...a} maxLength={60} {...register("private.contact_relationship")} />}
              </FormField>
            </div>
            <FormField id="private.disability_notes" label={t("needsNotes")} hint={t("needsNotesHint")} optionalLabel={tc("optional")}>
              {(a) => <Textarea {...a} rows={2} maxLength={1000} {...register("private.disability_notes")} />}
            </FormField>
            <FormField id="private.internal_notes" label={t("internalNotes")} optionalLabel={tc("optional")}>
              {(a) => <Textarea {...a} rows={2} maxLength={2000} {...register("private.internal_notes")} />}
            </FormField>
            <ToggleRow
              label={t("shareContact")}
              description={t("shareContactHint")}
              checked={values.private?.share_contact_with_allocated ?? true}
              onChange={(v) => setValue("private.share_contact_with_allocated", v)}
            />
          </>
        ) : (
          <p className="text-muted-foreground">{t("privateHidden")}</p>
        )}
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap gap-2 border-t bg-background/95 px-4 pb-safe pt-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:p-3">
        <Button type="submit" size="lg" loading={saving} loadingText={t("saving")}>
          <Save aria-hidden="true" /> {values.id ? t("saveChanges") : t("saveDraft")}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          {tc("cancel")}
        </Button>
        {dates.fields.length === 0 ? (
          <Button type="button" variant="outline" className="ml-auto hidden sm:inline-flex" onClick={addDate}>
            <Plus aria-hidden="true" /> {t("addDate")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function Section({ title, lead, icon, children }: { title: string; lead?: string; icon?: React.ReactNode; children: React.ReactNode }) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="space-y-4 rounded-2xl border bg-card p-5">
      <div>
        <h2 id={id} className="flex items-center gap-2 font-sans text-xl font-semibold">
          {icon}
          {title}
        </h2>
        {lead ? <p className="mt-1 text-muted-foreground">{lead}</p> : null}
      </div>
      {children}
    </section>
  );
}
