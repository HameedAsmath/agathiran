import type { ExtractedRequest } from "@/lib/validation/request";

/**
 * Rule-based reader for WhatsApp-style request messages (English + Tamil).
 * Works with no AI at all — used when Gemini is not configured, over quota or fails.
 * Ported from the v1 app's built-in reader, with the same forgiving approach:
 * it pre-fills a form that a coordinator ALWAYS reviews.
 */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTHS_TA: Array<[string, number]> = [
  ["ஜனவரி", 0], ["ஜன", 0], ["பிப்ரவரி", 1], ["பிப்", 1], ["மார்ச்", 2], ["மார்", 2], ["ஏப்ரல்", 3], ["ஏப்", 3],
  ["மே", 4], ["ஜூன்", 5], ["ஜூலை", 6], ["ஆகஸ்ட்", 7], ["ஆக", 7], ["செப்டம்பர்", 8], ["செப்", 8],
  ["அக்டோபர்", 9], ["அக்", 9], ["நவம்பர்", 10], ["நவ", 10], ["டிசம்பர்", 11], ["டிச", 11],
];

const SUBJECTS: Array<[RegExp, string]> = [
  [/\bsocial\s*science\b|\bsocial\b|சமூக அறிவியல்/i, "Social Science"],
  [/\bmath(?:s|ematics)?\b|கணிதம்/i, "Mathematics"],
  [/\bcomputer\s*science\b/i, "Computer Science"],
  [/\bscience\b|அறிவியல்/i, "Science"],
  [/\bphysics\b|இயற்பியல்/i, "Physics"],
  [/\bchemistry\b|வேதியியல்/i, "Chemistry"],
  [/\bbiology\b|\bbotany\b|\bzoology\b|உயிரியல்/i, "Biology"],
  [/\baccountancy\b/i, "Accountancy"],
  [/\bcommerce\b/i, "Commerce"],
  [/\beconomics\b/i, "Economics"],
  [/\bhistory\b|வரலாறு/i, "History"],
  [/\bhindi\b|இந்தி/i, "Hindi"],
  [/\benglish\b|ஆங்கிலம்/i, "English"],
  [/\btamil\b|தமிழ்/i, "Tamil"],
];

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Next occurrence of day/month on or after today (or the given year). */
function nextDate(day: number, month: number, year: number | null, today: Date): Date | null {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let d = new Date(year ?? t.getFullYear(), month, day);
  if (year === null && d < t) d = new Date(t.getFullYear() + 1, month, day);
  return d.getMonth() === month && d.getDate() === day ? d : null;
}

type FoundDate = { date: Date; index: number };

export function findDates(text: string, today: Date): FoundDate[] {
  const found: FoundDate[] = [];
  const push = (d: Date | null, index: number) => {
    if (d && !found.some((f) => +f.date === +d && Math.abs(f.index - index) < 12)) found.push({ date: d, index });
  };
  let m: RegExpExecArray | null;
  const r1 = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b(?!\s*(?:am|pm|a\.m|p\.m|hrs?\b|hours?|mins?))/gi;
  while ((m = r1.exec(text))) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : null;
    if (Number(m[2]) >= 1 && Number(m[2]) <= 12) push(nextDate(Number(m[1]), Number(m[2]) - 1, y, today), m.index);
  }
  const r2 = /\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s*,?\s*(\d{4}))?/gi;
  while ((m = r2.exec(text))) push(nextDate(Number(m[1]), MONTHS.indexOf(m[2].toLowerCase()), m[3] ? Number(m[3]) : null, today), m.index);
  const r3 = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?[\s-]+(\d{1,2})(?:st|nd|rd|th)?\b(?:\s*[,-]?\s*(\d{4}))?/gi;
  while ((m = r3.exec(text))) push(nextDate(Number(m[2]), MONTHS.indexOf(m[1].toLowerCase()), m[3] ? Number(m[3]) : null, today), m.index);
  for (const [word, month] of MONTHS_TA) {
    const r = new RegExp(`(\\d{1,2})\\s*${word}`, "g");
    while ((m = r.exec(text))) push(nextDate(Number(m[1]), month, null, today), m.index);
  }
  if (/\btomorrow\b|நாளை/i.test(text)) {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    push(d, text.search(/tomorrow|நாளை/i));
  } else if (/\btoday\b|இன்று/i.test(text)) {
    push(new Date(today.getFullYear(), today.getMonth(), today.getDate()), text.search(/today|இன்று/i));
  }
  return found.sort((a, b) => +a.date - +b.date);
}

/** "10 AM", "9.30am", "14:00", "காலை 10 மணி", "மாலை 4 மணி" → "HH:MM". */
export function findTime(s: string): string | null {
  const ta = s.match(/(காலை|மதியம்|மாலை|இரவு)?\s*(\d{1,2})(?:[:.](\d{2}))?\s*மணி/);
  if (ta) {
    let h = Number(ta[2]);
    if (/மாலை|இரவு/.test(ta[1] ?? "") && h < 12) h += 12;
    if (ta[1] === "மதியம்" && h < 6) h += 12;
    return h <= 23 ? `${pad(h)}:${pad(ta[3] ? Number(ta[3]) : 0)}` : null;
  }
  const m = s.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.?|p\.m\.?)/i) ?? s.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const ap = (m[3] ?? "").toLowerCase();
  if (ap.startsWith("p") && h < 12) h += 12;
  if (ap.startsWith("a") && h === 12) h = 0;
  return h <= 23 && min < 60 ? `${pad(h)}:${pad(min)}` : null;
}

function detectCategory(low: string): ExtractedRequest["category_key"] {
  if (/train|bus|station|platform|travel|escort|boarding|ரயில்|பேருந்து|பயண/.test(low)) return "travel_escort";
  if (/audio ?book|record(?:ing)? (?:the |a )?(?:book|text|chapter)|ஒலிப்புத்தக/.test(low)) return "audiobook_recording";
  if (/assignment|homework|record note|project work|அசைன்மென்ட்|ஒப்படை/.test(low)) return "assignment_support";
  if (/\bevent\b|camp|function|நிகழ்ச்சி|முகாம்/.test(low)) return "event_help";
  if (/scribe|exam|write|writer|எழுத்தர்|தேர்வு|பரீட்சை/.test(low)) return "exam_scribe";
  if (/\bread(?:er|ing)?\b|வாசி/.test(low)) return "reader";
  return null;
}

function languageCode(s: string): string | null {
  if (/tamil|தமிழ்/i.test(s)) return "ta";
  if (/english|ஆங்கில/i.test(s)) return "en";
  if (/hindi|இந்தி/i.test(s)) return "hi";
  return null;
}

function subjectIn(seg: string): string | null {
  // Ignore "Tamil medium" / "write in English" so they aren't read as subjects.
  const cleaned = seg.replace(/\b(tamil|english|hindi)\s+medium\b|(?:writ(?:e|es|ing)\s+in|medium)\s*:?\s*\S+|(தமிழ்|ஆங்கிலம்)\s*(?:வழி|மொழியில்)/gi, " ");
  return SUBJECTS.find(([re]) => re.test(cleaned))?.[1] ?? null;
}

type DistrictName = string | { name_en: string; name_ta: string };

export function parseRequestText(text: string, today: Date, districts: DistrictName[] = []): ExtractedRequest {
  const T = text.replace(/\r/g, "");
  const low = T.toLowerCase();
  const category = detectCategory(low);
  const dates = findDates(T, today);
  const byPosition = dates.slice().sort((a, b) => a.index - b.index);

  const range = T.match(/(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm))\s*(?:to|-|–|till|until)\s*(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm))/i);
  const reach = T.match(/(?:reach|report|come)\s*(?:by|at|before)\s*([0-9:.]+\s*(?:am|pm)?)/i)?.[1];
  const globalStart = range ? findTime(range[1]) : findTime(T);
  const globalEnd = range ? findTime(range[2]) : null;
  const cls = T.match(/\b(sslc|hsc|10th|11th|12th|\+1|\+2|b\.?com|b\.?a|b\.?sc|m\.?a|m\.?sc|diploma|semester|half[\s-]?yearly|quarterly|annual)\b/i)?.[0];
  const phone = T.replace(/[\s-]/g, "").match(/(?:\+?91)?([6-9]\d{9})/)?.[1] ?? null;
  const countMatch = T.match(/(\d{1,3}|one|two|three|four|five)\s*(?:female\s+|male\s+)?(?:scribes?|volunteers?|people|persons?|readers?|எழுத்தர்|பேர்)/i);
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  const needed = countMatch ? Math.min(200, Math.max(1, words[countMatch[1].toLowerCase()] ?? Number(countMatch[1]))) : null;
  // Only a gender attached to the volunteer counts ("female scribe"), not "Girls School".
  const gender = /\b(?:female|lady|ladies|woman|women)\s+(?:scribes?|volunteers?|readers?|escorts?)\b|பெண்\s*(?:எழுத்தர்|தன்னார்வலர்)/i.test(T)
    ? "female"
    : /\b(?:male|gents?)\s+(?:scribes?|volunteers?|readers?|escorts?)\b|ஆண்\s*(?:எழுத்தர்|தன்னார்வலர்)/i.test(T)
      ? "male"
      : null;

  // Place: "at X", "venue: X", or a "... School/College, Town" phrase.
  const placeMatch =
    T.match(/\b(?:venue|centre|center|place|at)\b[:\s]+([^\n]{4,160})/i)?.[1] ??
    T.match(/([A-Z][\w' ]{2,60}(?:School|College|Hospital|Institute|Centre|Center|Hall|Station|University)[^.\n]{0,60})/)?.[1] ??
    null;
  const placeClean = placeMatch
    ? placeMatch
        .split(/[.;]|\b\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)\b|\bneed\b|\bcontact\b/i)[0]
        .replace(/[,\s]+$/, "")
        .trim()
    : null;
  const [placeName, ...rest] = (placeClean ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  // Match English or Tamil district names ("Madurai" / "மதுரை", incl. Tamil case endings like மதுரையில்).
  // When several are mentioned (e.g. a journey), the one mentioned FIRST is the district.
  const districtFound =
    districts
      .map((d) => (typeof d === "string" ? { name_en: d, name_ta: "" } : d))
      .map((d) => {
        const en = T.search(new RegExp(`\\b${d.name_en}\\b`, "i"));
        const ta = d.name_ta ? T.indexOf(d.name_ta.replace(/ை$/, "")) : -1;
        const hits = [en, ta].filter((i) => i >= 0);
        return { name: d.name_en, at: hits.length ? Math.min(...hits) : -1 };
      })
      .filter((d) => d.at >= 0)
      .sort((a, b) => a.at - b.at)[0]?.name ?? null;
  const city = rest.length ? rest[rest.length - 1] : districtFound;

  const segments = !dates.length
    ? []
    : dates.map((d) => {
        const j = byPosition.indexOf(d);
        return { date: d.date, seg: T.slice(d.index, byPosition[j + 1]?.index ?? T.length) };
      });

  const extractedDates = segments.map(({ date, seg }) => {
    const firstLine = seg.split(/\n|,(?=\s*\d{1,2}[/.-])/)[0];
    return {
      on_date: ymd(date),
      subject: subjectIn(firstLine) ?? (segments.length === 1 ? subjectIn(T) : null),
      writing_language:
        languageCode(firstLine.match(/(?:writ(?:e|es|ing)\s+in|medium)\s*:?\s*\S+|\b(?:tamil|english)\s+medium\b|(?:தமிழ்|ஆங்கிலம்)\s*(?:வழி|மொழியில்)/i)?.[0] ?? "") ?? null,
      start_time: findTime(firstLine),
      end_time: null,
      volunteers_needed: null,
    };
  });

  // Tamil journeys: "<place>[ரயில் நிலையத்தில்] இருந்து <place>க்கு"
  const tamilJourney = T.match(/(\S+?)(?:\s+(?:ரயில்|பேருந்து)\s+நிலையத்தில்|யில்|இல்|ல்)?\s+இருந்து\s+(\S+?)(?:க்கு|கு)(?=\s|$|[.,])/);
  const tamilFrom = tamilJourney?.[1] ?? null;
  const tamilTo = tamilJourney?.[2] ?? null;

  const days = dates.length ? Math.round((+dates[0].date - +new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5) : 99;
  const label = { exam_scribe: "Exam scribe", reader: "Reader", travel_escort: "Travel escort", audiobook_recording: "Audiobook recording", assignment_support: "Assignment support", event_help: "Event help", other: "Volunteer" }[category ?? "other"];
  const courseLabel = cls ? (/^(sslc|hsc)$/i.test(cls) ? cls.toUpperCase() : cls.replace(/^./, (c) => c.toUpperCase())) : "";

  const missing: string[] = [];
  if (!dates.length) missing.push("date");
  if (!placeName && !city) missing.push("place");
  if (!globalStart && !extractedDates.some((d) => d.start_time)) missing.push("time");

  return {
    category_key: category,
    title: [courseLabel, courseLabel ? label.toLowerCase() : label].filter(Boolean).join(" ") || null,
    description: null,
    class_course: courseLabel || null,
    exam_name: cls && category === "exam_scribe" ? `${courseLabel} examination` : null,
    exam_type: null,
    writing_language: languageCode(T.match(/(?:writ(?:e|es|ing)\s+in|medium)\s*:?\s*\S+|\b(?:tamil|english)\s+medium\b/i)?.[0] ?? "") ?? null,
    district_name: districtFound,
    city: city ?? null,
    area: null,
    place_name: placeName ?? null,
    full_address: placeClean,
    start_time: extractedDates.every((d) => d.start_time === extractedDates[0]?.start_time) ? (extractedDates[0]?.start_time ?? globalStart) : globalStart,
    end_time: globalEnd,
    arrival_time: reach ? findTime(reach) : null,
    volunteers_needed: needed,
    preferred_gender: gender,
    urgent: days <= 3 || /urgent|அவசர/i.test(T),
    travel_from: T.match(/\bfrom\s+([A-Z][\w ]{2,40}?)\s+to\s+/)?.[1] ?? tamilFrom,
    travel_to: T.match(/\bfrom\s+[A-Z][\w ]{2,40}?\s+to\s+([A-Z][\w ]{2,40})/)?.[1] ?? tamilTo,
    travel_mode: /\btrain\b|ரயில்/i.test(T) ? "Train" : /\bbus\b|பேருந்து/i.test(T) ? "Bus" : null,
    contact_name: null,
    contact_phone: phone,
    beneficiary_notes:
      T.match(/\b(visually\s+(?:challenged|impaired)|hearing\s+impaired|blind|low\s+vision|physically\s+challenged)\b/i)?.[0] ??
      T.match(/(பார்வை\s*மாற்றுத்திறனாளி|பார்வையற்ற\S*|செவித்திறன்\s*\S+|மாற்றுத்திறனாளி)/)?.[0] ??
      null,
    dates: extractedDates,
    missing,
  };
}
