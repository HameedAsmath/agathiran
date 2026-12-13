"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Keyboard, Mic, MicOff, RotateCcw, SkipForward, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormAlert } from "@/components/auth/auth-card";
import { speak, useSpeechRecognition } from "@/lib/voice/use-speech";
import { cleanName, matchNamed, parseDays, parseHelpTypes, parseLanguages, parsePhone } from "@/lib/voice/parse";
import type { ReferenceData } from "@/lib/data/reference";
import type { VolunteerProfileInput } from "@/lib/validation/volunteer";
import { cn } from "@/lib/utils";

const QUESTIONS = ["name", "phone", "area", "district", "help", "languages", "days"] as const;
type QuestionKey = (typeof QUESTIONS)[number];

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

  function finish() {
    const v: VolunteerProfileInput = { ...initial, joined_by_voice: true };
    if (answers.name) v.full_name = cleanName(answers.name);
    if (answers.phone) v.phone = parsePhone(answers.phone) || answers.phone;
    if (answers.area) {
      v.area = answers.area.trim();
      const inArea = matchNamed(answers.area, reference.districts)[0];
      if (inArea && !v.district_id) v.district_id = inArea.id;
    }
    if (answers.district) {
      const d = matchNamed(answers.district, reference.districts)[0];
      if (d) {
        v.district_id = d.id;
        v.district_ids = Array.from(new Set([...(v.district_ids ?? []), d.id]));
      }
    }
    if (v.district_id && !(v.district_ids ?? []).length) v.district_ids = [Number(v.district_id)];
    if (answers.help) {
      const h = parseHelpTypes(answers.help);
      v.can_help_anything = h.anything || v.can_help_anything;
      v.category_ids = reference.categories.filter((c) => h.categoryKeys.includes(c.key)).map((c) => c.id);
    }
    if (answers.languages) {
      const codes = parseLanguages(answers.languages);
      if (codes.length) v.language_codes = codes;
    }
    if (answers.days) {
      const d = parseDays(answers.days);
      v.available_any_day = d.anyDay;
      v.available_weekdays = d.weekdays;
    }
    window.speechSynthesis?.cancel();
    onDone(v);
  }

  function next() {
    speech.stop();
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
            onClick={() => (speech.listening ? speech.stop() : speech.start((text) => setAnswer(text)))}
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
            {speech.listening ? speech.interim || t("listening") : value ? "" : t("tapToSpeak")}
          </p>
        </div>
      ) : (
        <FormAlert tone="info">{t("unsupported")}</FormAlert>
      )}

      {speech.error ? (
        <FormAlert tone={speech.error === "no-speech" ? "info" : "error"}>{t(`errors.${speech.error}`)}</FormAlert>
      ) : null}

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

      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0}>
          <ArrowLeft aria-hidden="true" /> {t("back")}
        </Button>
        {value ? (
          <Button variant="outline" onClick={() => setAnswer("")}>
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
