import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/analytics/csv";
import { parseRange, parseReportFilters } from "@/lib/analytics/report-params";

describe("csv", () => {
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("+91 98765")).toBe("'+91 98765");
    expect(csvCell("-5")).toBe("'-5");
    expect(csvCell("@me")).toBe("'@me");
    expect(csvCell(-5)).toBe("-5"); // real numbers stay numbers
  });
  it("quotes commas, quotes and new lines", () => {
    expect(csvCell("Anna Nagar, Madurai")).toBe('"Anna Nagar, Madurai"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell(null)).toBe("");
  });
  it("starts with a BOM so Tamil opens correctly in Excel", () => {
    const csv = toCsv(["பெயர்"], [["காவ்யா"]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("காவ்யா\r\n");
  });
});

describe("report filters", () => {
  it("drops unknown or malicious values", () => {
    const f = parseReportFilters({
      segment: "drop table",
      level: ["inactive", "boss"],
      district: ["3", "x", "-1", "99999"],
      lang: ["ta", "<script>"],
      tag: ["not-a-uuid", "6f9619ff-8b86-d011-b42d-00cf4fc964ff"],
      sort: "name_asc",
      page: "-4",
    });
    expect(f.segment).toBe("all");
    expect(f.levels).toEqual(["inactive"]);
    expect(f.districts).toEqual([3]);
    expect(f.languages).toEqual(["ta"]);
    expect(f.tags).toEqual(["6f9619ff-8b86-d011-b42d-00cf4fc964ff"]);
    expect(f.sort).toBe("name_asc");
    expect(f.page).toBe(1);
  });
  it("builds date ranges from presets and validates custom ranges", () => {
    expect(parseRange({ range: "30" }, "2026-12-13")).toEqual({ preset: "30", from: "2026-11-14", to: "2026-12-13" });
    expect(parseRange({ range: "custom", from: "2026-01-01", to: "2026-02-01" }, "2026-12-13")).toEqual({
      preset: "custom",
      from: "2026-01-01",
      to: "2026-02-01",
    });
    expect(parseRange({ range: "custom", from: "2026-03-01", to: "2026-02-01" }, "2026-12-13").preset).toBe("90");
  });
});
