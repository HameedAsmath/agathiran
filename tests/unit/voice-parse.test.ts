import { describe, expect, it } from "vitest";
import { ANY, cleanName, matchNamed, normaliseVoiceAnswer, pickDays, pickDistrict, pickHelp, pickLanguages, parseDays, parseHelpTypes, parseLanguages, parsePhone } from "@/lib/voice/parse";
import { normalizeIndianPhone } from "@/lib/validation/volunteer";

describe("parsePhone", () => {
  it("reads digits typed by speech engines", () => expect(parsePhone("98765 43210")).toBe("9876543210"));
  it("reads English number words with double/triple", () =>
    expect(parsePhone("nine eight double seven six five four triple three")).toBe("9877654333"));
  it("reads Tamil number words", () =>
    expect(parsePhone("ஒன்பது எட்டு ஏழு ஆறு ஐந்து நான்கு மூன்று இரண்டு ஒன்று பூஜ்ஜியம்")).toBe("9876543210"));
  it("drops the +91 prefix", () => expect(parsePhone("+91 98765 43210")).toBe("9876543210"));
});

describe("normalizeIndianPhone", () => {
  it.each([["+91 98765-43210", "9876543210"], ["09876543210", "9876543210"], ["98765 43210", "9876543210"]])("%s", (a, b) =>
    expect(normalizeIndianPhone(a)).toBe(b),
  );
});

describe("parseHelpTypes", () => {
  it("English", () => expect(parseHelpTypes("I can write exams and read books").categoryKeys).toEqual(["exam_scribe", "reader"]));
  it("Tamil", () => expect(parseHelpTypes("தேர்வு எழுத உதவுவேன், பயண துணையும்").categoryKeys).toEqual(["exam_scribe", "travel_escort"]));
  it("anything", () => expect(parseHelpTypes("எந்த உதவியும் செய்வேன்").anything).toBe(true));
});

describe("parseLanguages", () => {
  it("mixed", () => expect(parseLanguages("Tamil, English and கொஞ்சம் இந்தி")).toEqual(["ta", "en", "hi"]));
});

describe("parseDays", () => {
  it("weekend", () => expect(parseDays("weekends only")).toEqual({ weekdays: [0, 6], anyDay: false }));
  it("Tamil days", () => expect(parseDays("சனி மற்றும் ஞாயிறு")).toEqual({ weekdays: [0, 6], anyDay: false }));
  it("every day", () => expect(parseDays("எல்லா நாட்களும்").anyDay).toBe(true));
});

describe("matchNamed / cleanName", () => {
  const districts = [
    { id: 1, name_en: "Madurai", name_ta: "மதுரை" },
    { id: 2, name_en: "Theni", name_ta: "தேனி" },
  ];
  it("matches Tamil district names", () => expect(matchNamed("நான் மதுரையில் இருக்கிறேன்", districts).map((d) => d.id)).toEqual([1]));
  it("cleans names", () => expect(cleanName("my name is priya kumar.")).toBe("Priya Kumar"));
});

describe("normaliseVoiceAnswer (applied the moment an answer is heard)", () => {
  it("keeps a bare name, capitalised", () => {
    expect(normaliseVoiceAnswer("name", "hameed asmath")).toBe("Hameed Asmath");
    expect(normaliseVoiceAnswer("name", "my name is hameed asmath")).toBe("Hameed Asmath");
    expect(normaliseVoiceAnswer("name", "என் பெயர் ஹமீத்")).toBe("ஹமீத்");
  });
  it("turns a spoken phone number into digits straight away", () => {
    expect(normaliseVoiceAnswer("phone", "nine eight seven six five four three two one zero")).toBe("9876543210");
    expect(normaliseVoiceAnswer("phone", "98765 43210")).toBe("9876543210");
    expect(normaliseVoiceAnswer("phone", "ஒம்பது எட்டு ஏழு ஆறு அஞ்சு நாலு மூணு ரெண்டு ஒன்னு சுழியம்")).toBe("9876543210");
    expect(normaliseVoiceAnswer("phone", "நைன் எய்ட் செவன் சிக்ஸ் ஃபைவ் ஃபோர் த்ரீ டூ ஒன் ஜீரோ")).toBe("9876543210");
  });
  it("leaves unclear phone answers as said, so the person can correct them", () => {
    expect(normaliseVoiceAnswer("phone", "I don't know")).toBe("I don't know");
  });
  it("keeps other answers as said", () => expect(normaliseVoiceAnswer("area", " Anna Nagar ")).toBe("Anna Nagar"));
});

describe("multiple-choice voice answers only pick listed options", () => {
  const categories = [
    { key: "exam_scribe", name_en: "Exam scribe", name_ta: "தேர்வு எழுத்தர்" },
    { key: "reader", name_en: "Reader", name_ta: "வாசிப்பாளர்" },
    { key: "travel_escort", name_en: "Travel escort", name_ta: "பயணத் துணை" },
  ];
  const languages = [
    { code: "ta", name_en: "Tamil", name_ta: "தமிழ்" },
    { code: "en", name_en: "English", name_ta: "ஆங்கிலம்" },
  ];
  const districts = [
    { id: 1, name_en: "Madurai", name_ta: "மதுரை" },
    { id: 2, name_en: "Dindigul", name_ta: "திண்டுக்கல்" },
  ];
  it("ignores answers that match no option", () => {
    expect(pickHelp("I want to help by sleeping", categories)).toEqual([]);
    expect(pickLanguages("I speak dolphin", languages)).toEqual([]);
    expect(pickDays("whenever the moon is full")).toEqual([]);
    expect(pickDistrict("Mars", districts)).toEqual([]);
  });
  it("picks only the options that were said", () => {
    expect(pickHelp("I can write exams and read", categories).sort()).toEqual(["exam_scribe", "reader"]);
    expect(pickHelp("எதுவும் செய்வேன்", categories)).toEqual([ANY]);
    expect(pickLanguages("tamil and english", languages).sort()).toEqual(["en", "ta"]);
    expect(pickDays("saturday and sunday")).toEqual(["0", "6"]);
    expect(pickDays("any day")).toEqual([ANY]);
    expect(pickDistrict("நான் மதுரையில் இருக்கிறேன்", districts)).toEqual(["1"]);
  });
  it("matches English words from their start only", () => {
    expect(pickHelp("I already told you", categories)).toEqual([]); // not "read"
    expect(pickHelp("a small favour", categories)).toEqual([]); // not "all" = anything
    expect(pickHelp("reading", categories)).toEqual(["reader"]);
  });
});
