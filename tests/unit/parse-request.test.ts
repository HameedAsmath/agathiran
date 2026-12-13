import { describe, expect, it } from "vitest";
import { findDates, findTime, parseRequestText } from "@/lib/requests/parse-text";
import { extractedRequestSchema, requestFormSchema } from "@/lib/validation/request";

const today = new Date(2026, 11, 1); // 1 Dec 2026
const districts = ["Madurai", "Theni", "Dindigul"];

describe("findTime", () => {
  it.each([
    ["10 AM", "10:00"],
    ["9.30am", "09:30"],
    ["2 pm", "14:00"],
    ["14:00", "14:00"],
    ["காலை 10 மணி", "10:00"],
    ["மாலை 4 மணி", "16:00"],
    ["12 am", "00:00"],
  ])("%s → %s", (input, out) => expect(findTime(input)).toBe(out));
});

describe("findDates", () => {
  it("reads dd/mm, '17 Dec', 'Dec 18' and Tamil months", () => {
    const d = findDates("15/12 Tamil, 17 Dec English, Dec 18 maths, 19 டிசம்பர் science", today).map((x) => x.date.getDate());
    expect(d).toEqual([15, 17, 18, 19]);
  });
  it("rolls past dates into next year", () => {
    expect(findDates("10/11", today)[0].date.getFullYear()).toBe(2027);
  });
  it("does not read times as dates", () => {
    expect(findDates("reach by 9.30 am", today)).toEqual([]);
  });
});

describe("parseRequestText — brief example", () => {
  const msg =
    "My daughter needs a scribe for SSLC exams. 15/12 Tamil, 17/12 English, 18/12 Mathematics. Government Girls School, Madurai, 10 AM. Need one female scribe.";
  const r = parseRequestText(msg, today, districts);

  it("detects category, class and exam", () => {
    expect(r.category_key).toBe("exam_scribe");
    expect(r.class_course).toBe("SSLC");
    expect(r.title).toBe("SSLC exam scribe");
  });
  it("creates one date per exam with subjects", () => {
    expect(r.dates.map((d) => [d.on_date, d.subject])).toEqual([
      ["2026-12-15", "Tamil"],
      ["2026-12-17", "English"],
      ["2026-12-18", "Mathematics"],
    ]);
  });
  it("finds place, district, time, count and gender", () => {
    expect(r.place_name).toBe("Government Girls School");
    expect(r.city).toBe("Madurai");
    expect(r.district_name).toBe("Madurai");
    expect(r.start_time).toBe("10:00");
    expect(r.volunteers_needed).toBe(1);
    expect(r.preferred_gender).toBe("female");
    expect(r.missing).toEqual([]);
  });
  it("output always satisfies the shared extraction schema", () => {
    expect(extractedRequestSchema.safeParse(r).success).toBe(true);
  });
});

describe("parseRequestText — Tamil and travel", () => {
  it("Tamil message", () => {
    const r = parseRequestText("நாளை காலை 10 மணி மதுரை ரயில் நிலையத்தில் பயண துணை தேவை. தொடர்பு 9876543210", today, ["Madurai"]);
    expect(r.category_key).toBe("travel_escort");
    expect(r.dates[0].on_date).toBe("2026-12-02");
    expect(r.start_time).toBe("10:00");
    expect(r.contact_phone).toBe("9876543210");
    expect(r.urgent).toBe(true);
  });
  it("Tamil district, needs and journey", () => {
    const r = parseRequestText(
      "20/12 காலை 7 மணி மதுரை ரயில் நிலையத்தில் இருந்து சென்னைக்கு ரயில் பயண துணை தேவை. பார்வை மாற்றுத்திறனாளி. தொடர்பு 9876512345",
      today,
      [{ name_en: "Madurai", name_ta: "மதுரை" }, { name_en: "Chennai", name_ta: "சென்னை" }],
    );
    expect(r.district_name).toBe("Madurai");
    expect(r.beneficiary_notes).toBe("பார்வை மாற்றுத்திறனாளி");
    expect(r.travel_from).toBe("மதுரை");
    expect(r.travel_to).toBe("சென்னை");
    expect(r.start_time).toBe("07:00");
  });
  it("reports what's missing", () => {
    expect(parseRequestText("Need a reader for a student", today).missing).toEqual(["date", "place", "time"]);
  });
});

describe("requestFormSchema", () => {
  it("accepts a minimal draft and normalises the contact phone", () => {
    const r = requestFormSchema.parse({ category_id: 1, title: "Reader needed", private: { contact_phone: "+91 98765 43210" } });
    expect(r.private.contact_phone).toBe("9876543210");
    expect(r.dates).toEqual([]);
  });
  it("rejects an end time before the start time", () => {
    const r = requestFormSchema.safeParse({ category_id: 1, title: "Reader", dates: [{ on_date: "2026-12-15", start_time: "10:00", end_time: "09:00" }] });
    expect(r.success).toBe(false);
  });
  it("rejects non-https map links", () => {
    expect(requestFormSchema.safeParse({ category_id: 1, title: "Reader", maps_url: "javascript:alert(1)" }).success).toBe(false);
  });
});
