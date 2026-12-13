import { describe, expect, it } from "vitest";
import { jpegToPdf } from "@/lib/poster/pdf";
import { posterConfigSchema } from "@/lib/poster/config";

describe("jpegToPdf", () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
  const pdf = jpegToPdf(fakeJpeg, 1080, 1080);
  const text = new TextDecoder("latin1").decode(pdf);

  it("is a PDF with header and EOF", () => {
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
  });
  it("embeds the image bytes unchanged with the right length", () => {
    expect(text).toContain("/Filter /DCTDecode /Length 9");
    expect(text).toContain("/Width 1080 /Height 1080");
  });
  it("has a correct xref table (offsets point at objects)", () => {
    const xref = Number(text.match(/startxref\n(\d+)/)![1]);
    expect(text.slice(xref, xref + 4)).toBe("xref");
    const offsets = [...text.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    offsets.forEach((o, i) => expect(text.slice(o, o + 7)).toBe(`${i + 1} 0 obj`));
  });
});

describe("posterConfigSchema", () => {
  it("fills safe defaults and rejects bad colours", () => {
    expect(posterConfigSchema.parse({}).format).toBe("square");
    expect(posterConfigSchema.safeParse({ primary: "red;" }).success).toBe(false);
  });
});
