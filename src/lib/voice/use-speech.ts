"use client";

import * as React from "react";

/** Minimal typings for the Web Speech API (not in TypeScript's DOM lib). */
type RecognitionResultEvent = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> };
type RecognitionErrorEvent = { error: string };
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type SpeechError = "not-allowed" | "no-speech" | "network" | "unsupported" | "other";

const noop = () => () => {};

/** Speech-to-text with interim results. Never auto-starts; always user-initiated. */
export function useSpeechRecognition(lang: "ta-IN" | "en-IN") {
  const supported = React.useSyncExternalStore(noop, () => getCtor() !== null, () => false);
  const [listening, setListening] = React.useState(false);
  const [interim, setInterim] = React.useState("");
  const [error, setError] = React.useState<SpeechError | null>(null);
  const recRef = React.useRef<Recognition | null>(null);

  const stop = React.useCallback(() => recRef.current?.stop(), []);

  const start = React.useCallback(
    (onFinal: (text: string) => void) => {
      const Ctor = getCtor();
      if (!Ctor) return setError("unsupported");
      recRef.current?.abort();
      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      let finalText = "";
      // Last thing heard that was not (yet) marked final. Short answers — a name, a number —
      // often end without a "final" result (especially when the person taps stop), so we keep it.
      let lastPartial = "";
      rec.onresult = (e) => {
        let partial = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalText += r[0].transcript;
          else partial += r[0].transcript;
        }
        lastPartial = partial;
        setInterim(finalText + partial);
      };
      rec.onerror = (e) => {
        setError(
          e.error === "not-allowed" || e.error === "service-not-allowed"
            ? "not-allowed"
            : e.error === "no-speech"
              ? "no-speech"
              : e.error === "network"
                ? "network"
                : "other",
        );
      };
      rec.onend = () => {
        setListening(false);
        setInterim("");
        const heard = `${finalText} ${lastPartial}`.trim();
        if (heard) onFinal(heard);
      };
      setError(null);
      setInterim("");
      recRef.current = rec;
      try {
        rec.start();
        setListening(true);
      } catch {
        setError("other");
      }
    },
    [lang],
  );

  React.useEffect(() => () => recRef.current?.abort(), []);

  return { supported, listening, interim, error, start, stop, clearError: () => setError(null) };
}

/** Read a question aloud (text-to-speech). Silently does nothing where unsupported. */
export function speak(text: string, lang: "ta-IN" | "en-IN") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.92;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
}
