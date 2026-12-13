/**
 * Turn spoken answers (English or Tamil, as transcribed by the browser) into
 * structured profile fields. Pure functions — no browser APIs — so they are unit-tested.
 * Matching is deliberately forgiving; the volunteer always reviews and edits the result.
 */

const DIGIT_WORDS: Record<string, string> = {
  zero: "0", oh: "0", o: "0", one: "1", two: "2", to: "2", too: "2", three: "3", four: "4", for: "4",
  five: "5", six: "6", seven: "7", eight: "8", nine: "9",
  // Tamil
  பூஜ்ஜியம்: "0", பூஜ்யம்: "0", சைபர்: "0", ஒன்று: "1", ஒண்ணு: "1", இரண்டு: "2", ரெண்டு: "2",
  மூன்று: "3", மூணு: "3", நான்கு: "4", நாலு: "4", ஐந்து: "5", அஞ்சு: "5", ஆறு: "6", ஏழு: "7",
  எட்டு: "8", ஒன்பது: "9",
};

const MULTIPLIERS: Record<string, number> = { double: 2, triple: 3, டபுள்: 2, ட்ரிபிள்: 3 };

/** "nine eight double seven …" / "98765 43210" / "ஒன்பது எட்டு …" → "9877…" */
export function parsePhone(spoken: string): string {
  const tokens = spoken.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  let out = "";
  let repeat = 1;
  for (const tok of tokens) {
    if (MULTIPLIERS[tok]) {
      repeat = MULTIPLIERS[tok];
      continue;
    }
    const digits = /^\d+$/.test(tok) ? tok : DIGIT_WORDS[tok];
    if (!digits) continue;
    out += digits.length === 1 ? digits.repeat(repeat) : digits;
    repeat = 1;
  }
  if (out.length === 12 && out.startsWith("91")) out = out.slice(2);
  return out;
}

const norm = (s: string) => s.toLowerCase().normalize("NFC");

/** Find items whose English or Tamil name appears in the answer. */
export function matchNamed<T extends { name_en: string; name_ta: string }>(spoken: string, items: T[]): T[] {
  const s = norm(spoken);
  return items.filter((i) => s.includes(norm(i.name_en)) || s.includes(norm(i.name_ta)));
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  exam_scribe: ["scribe", "exam", "write", "writing", "எழுத்தர்", "எழுது", "தேர்வு"],
  reader: ["read", "reader", "reading", "வாசி", "படித்து"],
  travel_escort: ["travel", "escort", "train", "bus", "journey", "பயண", "ரயில்", "பேருந்து", "துணை"],
  audiobook_recording: ["audio", "record", "recording", "audiobook", "ஒலி", "பதிவு", "குரல்"],
  assignment_support: ["assignment", "homework", "type", "typing", "ஒப்படை", "வீட்டுப்பாடம்"],
  event_help: ["event", "camp", "function", "நிகழ்ச்சி", "முகாம்"],
};
const ANY_KEYWORDS = ["any", "anything", "all", "everything", "எதுவும்", "எல்லா", "எந்த உதவி", "அனைத்து"];

export function parseHelpTypes(spoken: string): { categoryKeys: string[]; anything: boolean } {
  const s = norm(spoken);
  const categoryKeys = Object.entries(CATEGORY_KEYWORDS)
    .filter(([, words]) => words.some((w) => s.includes(w)))
    .map(([k]) => k);
  const anything = ANY_KEYWORDS.some((w) => s.includes(w));
  return { categoryKeys, anything };
}

const LANGUAGE_KEYWORDS: Record<string, string[]> = {
  ta: ["tamil", "தமிழ்"],
  en: ["english", "ஆங்கிலம்", "இங்கிலீஷ்"],
  hi: ["hindi", "இந்தி", "ஹிந்தி"],
  te: ["telugu", "தெலுங்கு"],
  ml: ["malayalam", "மலையாளம்"],
  kn: ["kannada", "கன்னடம்"],
  ur: ["urdu", "உருது"],
  isl: ["sign language", "சைகை"],
};

export function parseLanguages(spoken: string): string[] {
  const s = norm(spoken);
  return Object.entries(LANGUAGE_KEYWORDS)
    .filter(([, words]) => words.some((w) => s.includes(w)))
    .map(([code]) => code);
}

const DAY_KEYWORDS: Array<[number, string[]]> = [
  [0, ["sunday", "ஞாயிறு"]],
  [1, ["monday", "திங்கள்"]],
  [2, ["tuesday", "செவ்வாய்"]],
  [3, ["wednesday", "புதன்"]],
  [4, ["thursday", "வியாழன்"]],
  [5, ["friday", "வெள்ளி"]],
  [6, ["saturday", "சனி"]],
];

export function parseDays(spoken: string): { weekdays: number[]; anyDay: boolean } {
  const s = norm(spoken);
  if (["all days", "every day", "everyday", "any day", "எல்லா நாட்களும்", "எல்லா நாளும்", "தினமும்", "எந்த நாளும்"].some((w) => s.includes(w))) {
    return { weekdays: [], anyDay: true };
  }
  const days = new Set<number>();
  for (const [d, words] of DAY_KEYWORDS) if (words.some((w) => s.includes(w))) days.add(d);
  if (s.includes("weekend") || s.includes("வார இறுதி")) {
    days.add(0);
    days.add(6);
  }
  if (s.includes("weekday") || s.includes("வார நாட்கள்")) [1, 2, 3, 4, 5].forEach((d) => days.add(d));
  return { weekdays: [...days].sort(), anyDay: false };
}

/** Light clean-up for a spoken name: trim filler, capitalise English words. */
export function cleanName(spoken: string): string {
  const s = spoken
    .replace(/^(my name is|i am|i'm|this is|என் பெயர்|என்னுடைய பெயர்|நான்)\s*/i, "")
    .replace(/[.,!?]+$/g, "")
    .trim();
  return s.replace(/\b([a-z])/g, (m) => m.toUpperCase());
}
