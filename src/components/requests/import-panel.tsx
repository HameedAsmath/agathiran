"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { FileUp, Mic, MicOff, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { extractRequestAction, type ExtractResult } from "@/app/(site)/admin/requests/actions";
import { useSpeechRecognition } from "@/lib/voice/use-speech";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/native-select";
import { FormAlert } from "@/components/auth/auth-card";

/**
 * "Start quickly": paste a WhatsApp message, dictate, or attach a screenshot/PDF.
 * The result only PRE-FILLS the form — nothing is saved or published automatically.
 */
export function ImportPanel({ onExtracted }: { onExtracted: (r: ExtractResult, sourceText: string, via: "whatsapp_text" | "voice" | "document") => void }) {
  const t = useTranslations("requestForm.import");
  const te = useTranslations("errors");
  const [text, setText] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [lang, setLang] = React.useState<"ta-IN" | "en-IN">("ta-IN");
  const [dictated, setDictated] = React.useState(false);
  const speech = useSpeechRecognition(lang);
  const fileRef = React.useRef<HTMLInputElement>(null);

  async function read() {
    setBusy(true);
    const fd = new FormData();
    fd.set("text", text);
    if (file) fd.set("file", file);
    const res = await extractRequestAction(fd).catch(() => null);
    setBusy(false);
    if (!res) return toast.error(te("network"));
    if (!res.ok) return toast.error(te(res.error));
    onExtracted(res.data!, text, file ? "document" : dictated ? "voice" : "whatsapp_text");
  }

  return (
    <section aria-labelledby="import-title" className="space-y-4 rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft/40 p-5">
      <div>
        <h2 id="import-title" className="flex items-center gap-2 font-sans text-xl font-semibold">
          <Sparkles className="size-5 text-primary" aria-hidden="true" /> {t("title")}
        </h2>
        <p className="mt-1 text-muted-foreground">{t("lead")}</p>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="import-text" className="font-semibold">
          {t("textLabel")}
        </label>
        <Textarea
          id="import-text"
          rows={5}
          maxLength={8000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("placeholder")}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {speech.supported ? (
          <>
            <Button
              type="button"
              variant={speech.listening ? "destructive" : "outline"}
              aria-pressed={speech.listening}
              onClick={() =>
                speech.listening
                  ? speech.stop()
                  : speech.start((said) => {
                      setDictated(true);
                      setText((prev) => (prev ? `${prev} ${said}` : said));
                    })
              }
            >
              {speech.listening ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
              {speech.listening ? t("stopDictation") : t("dictate")}
            </Button>
            <label className="sr-only" htmlFor="dictation-lang">
              {t("dictationLanguage")}
            </label>
            <select
              id="dictation-lang"
              className="min-h-11 rounded-lg border-2 border-input bg-card px-2"
              value={lang}
              onChange={(e) => setLang(e.target.value as "ta-IN" | "en-IN")}
            >
              <option value="ta-IN">தமிழ்</option>
              <option value="en-IN">English</option>
            </select>
          </>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          className="sr-only"
          id="import-file"
          tabIndex={-1}
          aria-label={t("attach")}
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
          <FileUp aria-hidden="true" /> {t("attach")}
        </Button>
        {file ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1 text-sm">
            {file.name}
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-full hover:bg-secondary"
              aria-label={t("removeFile")}
              onClick={() => {
                setFile(null);
                if (fileRef.current) fileRef.current.value = "";
              }}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </span>
        ) : null}
        <Button type="button" className="ml-auto" onClick={read} loading={busy} loadingText={t("reading")} disabled={!text.trim() && !file}>
          <Sparkles aria-hidden="true" /> {t("read")}
        </Button>
      </div>
      {speech.listening && speech.interim ? <p aria-live="polite" className="text-sm italic">{speech.interim}</p> : null}
      <FormAlert tone="info">{t("privacy")}</FormAlert>
    </section>
  );
}
