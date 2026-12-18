"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Keyboard, Mic, MicOff, RotateCcw, SkipForward, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormAlert } from "@/components/auth/auth-card";
import { speak, useSpeechRecognition } from "@/lib/voice/use-speech";
import { ANY, cleanName, matchNamed, normaliseVoiceAnswer, parsePhone, pickDays, pickDistrict, pickHelp, pickLanguages } from "@/lib/voice/parse";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { NativeSelect } from "@/components/ui/native-select";
import type { ReferenceData } from "@/lib/data/reference";
import type { VolunteerProfileInput } from "@/lib/validation/volunteer";
import { cn } from "@/lib/utils";

const QUESTIONS = ["name", "phone", "area", "district", "help", "languages", "days"] as const;
type QuestionKey = (typeof QUESTIONS)[number];
/** Questions with fixed options: voice can only tick options from the list. */
const CHOICE_KEYS = ["district", "help", "languages", "days"] as const;
type ChoiceKey = (typeof CHOICE_KEYS)[number];
const isChoice = (k: QuestionKey): k is ChoiceKey => (CHOICE_KEYS as readonly string[]).includes(k);

/**
 * Question-by-question spoken onboarding. Every answer is shown as editable text,
 * can be repeated, skipped, or typed instead. Nothing is saved until the volunteer
 * reviews the regular form that follows.
 */
export function VoiceOnboarding({
  initial,
  reference,
  onDone,
  onSwitchToTyping,
}: {
  initial: VolunteerProfileInput;
  reference: ReferenceData;
  onDone: (values: VolunteerProfileInput) => void;
  onSwitchToTyping: () => void;
}) {
  const t = useTranslations("voice");
  const [lang, setLang] = React.useState<"ta-IN" | "en-IN" | null>(null);
  const [index, setIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Partial<Record<QuestionKey, string>>>({});
  const [choices, setChoices] = React.useState<Partial<Record<ChoiceKey, string[]>>>({});
  // What was heard when it matched none of the options (shown, never saved).
  const [noMatch, setNoMatch] = React.useState<string | null>(null);
  const tw = useTranslations("weekdays");
  const tf = useTranslations("onboarding.fields");
  const speech = useSpeechRecognition(lang ?? "en-IN");
  const questionRef = React.useRef<HTMLHeadingElement>(null);

  const key = QUESTIONS[index];
  const qLocale = lang === "ta-IN" ? "ta" : "en";
  // Questions are asked in the language the volunteer chose to SPEAK, not the UI language.
  const question = lang ? t(`q.${key}.${qLocale}`) : "";
  const hint = lang ? t(`q.${key}.${qLocale}Hint`) : "";

  React.useEffect(() => {
    if (!lang) return;
    questionRef.current?.focus();
    speak(question, lang);
  }, [index, lang, question]);

  function setAnswer(value: string) {
    setAnswers((a) => ({ ...a, [key]: value }));
  }

  function setChoice(k: ChoiceKey, values: string[]) {
    setChoices((c) => ({ ...c, [k]: values }));
  }

  /** Voice answer for a choice question: tick only matching options; otherwise explain. */
  function onChoiceHeard(k: ChoiceKey, heard: string) {
    const picks =
      k === "district"
        ? pickDistrict(heard, reference.districts)
        : k === "help"
          ? pickHelp(heard, reference.categories)
          : k === "languages"
            ? pickLanguages(heard, reference.languages)
            : pickDays(heard);
    if (!picks.length) {
      setNoMatch(heard);
      return;
    }
    setNoMatch(null);
    setChoices((c) => {
      if (k === "district") return { ...c, district: picks };
      const merged = Array.from(new Set([...(c[k] ?? []), ...picks]));
      // "Any day" stands alone; naming specific days replaces it (and vice versa).
      if (k === "days") return { ...c, days: picks.includes(ANY) ? [ANY] : merged.filter((d) => d !== ANY) };
      return { ...c, [k]: merged };
    });
  }

  function finish() {
    const v: VolunteerProfileInput = { ...initial, joined_by_voice: true };
    if (answers.name) v.full_name = cleanName(answers.name);
    if (answers.phone) v.phone = parsePhone(answers.phone) || answers.phone;
    if (answers.area) {
      v.area = answers.area.trim();
      const inArea = matchNamed(answers.area, reference.districts)[0];
      if (inArea && !v.district_id) v.district_id = inArea.id;
    }
    const district = Number(choices.district?.[0]);
    if (district) {
      v.district_id = district;
      v.district_ids = Array.from(new Set([...(v.district_ids ?? []), district]));
    }
    if (v.district_id && !(v.district_ids ?? []).length) v.district_ids = [Number(v.district_id)];
    if (choices.help?.length) {
      v.can_help_anything = choices.help.includes(ANY) || v.can_help_anything;
      v.category_ids = reference.categories.filter((c) => choices.help!.includes(c.key)).map((c) => c.id);
    }
    if (choices.languages?.length) v.language_codes = choices.languages;
    if (choices.days?.length) {
      v.available_any_day = choices.days.includes(ANY);
      v.available_weekdays = choices.days.filter((d) => d !== ANY).map(Number);
    }
    window.speechSynthesis?.cancel();
    onDone(v);
  }

  function next() {
    speech.stop();
    setNoMatch(null);
    if (index < QUESTIONS.length - 1) setIndex(index + 1);
    else finish();
  }

  if (!lang) {
    return (
      <div className="space-y-5 rounded-2xl border bg-card p-6 text-center sm:p-10">
        <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Mic className="size-10" aria-hidden="true" />
        </span>
        <h2 className="text-2xl font-semibold sm:text-3xl">{t("introTitle")}</h2>
        <p className="mx-auto max-w-md text-lg text-muted-foreground">{t("introBody")}</p>
        {!speech.supported ? <FormAlert tone="info">{t("unsupported")}</FormAlert> : null}
        <p className="font-semibold">{t("chooseLanguage")}</p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" lang="ta" onClick={() => setLang("ta-IN")}>
            தமிழில் பேசுவேன்
          </Button>
          <Button size="lg" variant="outline" lang="en" onClick={() => setLang("en-IN")}>
            I&apos;ll speak in English
          </Button>
        </div>
        <Button variant="link" onClick={onSwitchToTyping}>
          <Keyboard aria-hidden="true" /> {t("preferTyping")}
        </Button>
      </div>
    );
  }

  const value = answers[key] ?? "";
  const picked = isChoice(key) ? (choices[key] ?? []) : [];
  const hasAnswer = isChoice(key) ? picked.length > 0 : Boolean(value);

  return (
    <div className="space-y-5 rounded-2xl border bg-card p-5 sm:p-8">
      <p className="text-sm font-semibold text-muted-foreground">
        {t("questionOf", { current: index + 1, total: QUESTIONS.length })}
      </p>
      <div className="flex items-start gap-3">
        <h2 ref={questionRef} tabIndex={-1} lang={qLocale} className="flex-1 text-2xl font-semibold outline-none sm:text-3xl">
          {question}
        </h2>
        <Button variant="ghost" size="icon" onClick={() => speak(question, lang)} aria-label={t("listenAgain")}>
          <Volume2 aria-hidden="true" />
        </Button>
      </div>
      <p className="text-muted-foreground" lang={qLocale}>
        {hint}
      </p>

      {speech.supported ? (
        <div className="flex flex-col items-center gap-3 py-2">
          <button
            type="button"
            onClick={() => (speech.listening ? speech.stop() : speech.start((text) => (isChoice(key) ? onChoiceHeard(key, text) : setAnswer(normaliseVoiceAnswer(key, text)))))}
            aria-pressed={speech.listening}
            aria-label={speech.listening ? t("stopListening") : t("startListening")}
            className={cn(
              "flex size-28 items-center justify-center rounded-full text-primary-foreground shadow-lg transition-transform focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ring",
              speech.listening ? "scale-105 bg-destructive motion-safe:animate-pulse" : "bg-primary hover:scale-105",
            )}
          >
            {speech.listening ? <MicOff className="size-12" aria-hidden="true" /> : <Mic className="size-12" aria-hidden="true" />}
          </button>
          <p role="status" aria-live="polite" className="min-h-6 text-center font-medium">
            {speech.listening ? speech.interim || t("listening") : hasAnswer ? "" : t("tapToSpeak")}
          </p>
        </div>
      ) : (
        <FormAlert tone="info">{t("unsupported")}</FormAlert>
      )}

      {speech.error ? (
        <FormAlert tone={speech.error === "no-speech" ? "info" : "error"}>{t(`errors.${speech.error}`)}</FormAlert>
      ) : null}

      {noMatch ? (
        <FormAlert tone="info">{t("noMatch", { heard: noMatch })}</FormAlert>
      ) : null}

      {key === "district" ? (
        <div className="space-y-1.5">
          <label htmlFor="voice-district" className="block font-semibold">
            {t("yourAnswer")}
          </label>
          <NativeSelect id="voice-district" value={picked[0] ?? ""} onChange={(e) => setChoice("district", e.target.value ? [e.target.value] : [])}>
            <option value="">{t("chooseOne")}</option>
            {reference.districts.map((d) => (
              <option key={d.id} value={d.id}>
                {qLocale === "ta" ? d.name_ta : d.name_en}
              </option>
            ))}
          </NativeSelect>
        </div>
      ) : isChoice(key) ? (
        <ChoiceChips
          name={`voice-${key}`}
          selectAll={key === "languages"}
          collapsible={false}
          legend={t("yourAnswer")}
          hint={t("tapOptions")}
          value={picked}
          onChange={(next) => {
            setNoMatch(null);
            if (key === "days") {
              const addedAny = next.includes(ANY) && !picked.includes(ANY);
              setChoice("days", addedAny ? [ANY] : next.filter((d) => d !== ANY || next.length === 1));
            } else setChoice(key, next);
          }}
          options={
            key === "help"
              ? [
                  { value: ANY, label: tf("canHelpAnything") },
                  ...reference.categories.map((c) => ({ value: c.key, label: qLocale === "ta" ? c.name_ta : c.name_en })),
                ]
              : key === "languages"
                ? reference.languages.map((l) => ({ value: l.code, label: qLocale === "ta" ? l.name_ta : l.name_en }))
                : [
                    { value: ANY, label: tf("anyDay") },
                    ...[1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: String(d), label: tw(`d${d}`) })),
                  ]
          }
        />
      ) : (
      <div className="space-y-1.5">
        <label htmlFor="voice-answer" className="block font-semibold">
          {t("yourAnswer")}
        </label>
        <Input
          id="voice-answer"
          value={value}
          onChange={(e) => setAnswer(e.target.value)}
          inputMode={key === "phone" ? "tel" : "text"}
          placeholder={t("typeInstead")}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              next();
            }
          }}
        />
      </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0}>
          <ArrowLeft aria-hidden="true" /> {t("back")}
        </Button>
        {hasAnswer ? (
          <Button
            variant="outline"
            onClick={() => {
              setNoMatch(null);
              if (isChoice(key)) setChoice(key, []);
              else setAnswer("");
            }}
          >
            <RotateCcw aria-hidden="true" /> {t("repeat")}
          </Button>
        ) : (
          <Button variant="outline" onClick={next}>
            <SkipForward aria-hidden="true" /> {t("skip")}
          </Button>
        )}
        <Button className="ml-auto" size="lg" onClick={next}>
          {index === QUESTIONS.length - 1 ? t("reviewAnswers") : t("next")} <ArrowRight aria-hidden="true" />
        </Button>
      </div>
      <Button variant="link" onClick={onSwitchToTyping}>
        <Keyboard aria-hidden="true" /> {t("preferTyping")}
      </Button>
    </div>
  );
}
