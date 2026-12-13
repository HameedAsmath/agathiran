import { describe, expect, it } from "vitest";
import { cleanName, matchNamed, parseDays, parseHelpTypes, parseLanguages, parsePhone } from "@/lib/voice/parse";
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
