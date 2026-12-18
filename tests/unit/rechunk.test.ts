import { describe, expect, it } from "vitest";
import { DEFAULT_RECHUNK, rechunkPart, splitLong, tailTokens, type Piece } from "@/lib/syllabus/rechunk";
import { estimateTokens } from "@/lib/text/tokens";

const sentence = (i: number) => `Sentence number ${i} explains how light bends when it enters glass from air.`;
const paragraph = (start: number, n: number) => Array.from({ length: n }, (_, k) => sentence(start + k)).join(" ");
const piece = (text: string, section = "Refraction", page = 1): Piece => ({ text, section, page_start: page, page_end: page });

/** Text of a chunk without the overlap carried over from the previous one. */
const own = (c: { text: string; overlap_chars: number }) => c.text.slice(c.overlap_chars);
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

describe("splitLong", () => {
  it("leaves short text alone", () => {
    expect(splitLong("short text", 500)).toEqual(["short text"]);
  });

  it("splits long text into pieces within the limit", () => {
    const text = [paragraph(0, 40), paragraph(40, 40), paragraph(80, 40)].join("\n\n");
    const parts = splitLong(text, 200);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(estimateTokens(p)).toBeLessThanOrEqual(200);
    expect(squash(parts.join(" "))).toBe(squash(text));
  });

  it("splits Hindi text at the danda", () => {
    const hi = Array.from({ length: 120 }, (_, i) => `प्रकाश का अपवर्तन वाक्य संख्या ${i} है।`).join(" ");
    const parts = splitLong(hi, 150);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(estimateTokens(p)).toBeLessThanOrEqual(150);
    expect(parts[0].trim().endsWith("।")).toBe(true);
  });
});

describe("tailTokens", () => {
  it("returns roughly n tokens from the end at a word boundary", () => {
    const text = paragraph(0, 30);
    const tail = tailTokens(text, 50);
    expect(text.endsWith(tail)).toBe(true);
    expect(estimateTokens(tail)).toBeGreaterThanOrEqual(50);
    expect(estimateTokens(tail)).toBeLessThan(70);
  });

  it("returns nothing when the text is shorter than the overlap", () => {
    expect(tailTokens("tiny", 50)).toBe("");
  });
});

describe("rechunkPart", () => {
  it("merges small pieces up to the target size", () => {
    const pieces = Array.from({ length: 30 }, (_, i) => piece(paragraph(i * 3, 3), "Refraction", i + 1));
    const out = rechunkPart(pieces);
    expect(out.length).toBeLessThan(pieces.length);
    for (const c of out) expect(estimateTokens(own(c))).toBeLessThanOrEqual(DEFAULT_RECHUNK.maxTokens);
  });

  it("keeps all the text, in order, once overlap is removed", () => {
    const pieces = [piece(paragraph(0, 60)), piece(paragraph(60, 5)), piece(paragraph(65, 80))];
    const out = rechunkPart(pieces);
    expect(squash(out.map(own).join(" "))).toBe(squash(pieces.map((p) => p.text).join(" ")));
  });

  it("starts each chunk after the first with the tail of the previous one", () => {
    const out = rechunkPart([piece(paragraph(0, 200))]);
    expect(out.length).toBeGreaterThan(1);
    expect(out[0].overlap_chars).toBe(0);
    for (let i = 1; i < out.length; i++) {
      const overlap = out[i].text.slice(0, out[i].overlap_chars).trim();
      expect(overlap.length).toBeGreaterThan(0);
      expect(own(out[i - 1]).trim().endsWith(overlap)).toBe(true);
    }
  });

  it("folds a tiny trailing piece into the previous chunk", () => {
    const out = rechunkPart([piece(paragraph(0, 25)), piece("A short closing line.")]);
    expect(out).toHaveLength(1);
    expect(out[0].text).toContain("A short closing line.");
  });

  it("tracks page ranges and joins section names", () => {
    const out = rechunkPart([piece(paragraph(0, 4), "Refraction", 3), piece(paragraph(4, 4), "Lenses", 5)]);
    expect(out).toHaveLength(1);
    expect(out[0].page_start).toBe(3);
    expect(out[0].page_end).toBe(5);
    expect(out[0].section).toBe("Refraction · Lenses");
  });

  it("drops empty pieces", () => {
    expect(rechunkPart([piece("   "), piece("")])).toEqual([]);
  });
});
