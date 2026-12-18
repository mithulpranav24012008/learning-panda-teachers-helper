import { describe, expect, it } from "vitest";
import { devanagariShare, estimateTokens, letterShare } from "@/lib/text/tokens";
import { flagChunk } from "../../scripts/ingest/verify";

describe("estimateTokens", () => {
  it("is roughly a quarter of the characters for English", () => {
    const n = estimateTokens("The quick brown fox jumps over the lazy dog. ".repeat(10));
    expect(n).toBeGreaterThan(80);
    expect(n).toBeLessThan(130);
  });

  it("counts Devanagari as denser than Latin", () => {
    const hi = "प्रकाश का अपवर्तन";
    const en = "pkkkkkkkkkkkkkkkk"; // same number of characters
    expect(estimateTokens(hi)).toBeGreaterThan(estimateTokens(en));
  });
});

describe("script shares", () => {
  it("measures Devanagari share of letters", () => {
    expect(devanagariShare("जैव प्रक्रम")).toBe(1);
    expect(devanagariShare("Life Processes")).toBe(0);
    expect(devanagariShare("123 !!")).toBe(0);
  });

  it("measures letter share of non-space characters", () => {
    expect(letterShare("abc 123")).toBe(1);
    expect(letterShare("|||---~~~a")).toBeLessThan(0.2);
  });
});

describe("flagChunk", () => {
  const base = { overlap_chars: 0, medium: "en" as const };

  it("passes a normal chunk", () => {
    expect(flagChunk({ ...base, text: "Light bends when it passes from air into glass. ".repeat(10), tokens: 120 })).toEqual([]);
  });

  it("flags empty, short and garbled chunks", () => {
    expect(flagChunk({ ...base, text: "   ", tokens: 0 })).toEqual(["empty"]);
    expect(flagChunk({ ...base, text: "Too short.", tokens: 3 })).toContain("short");
    expect(flagChunk({ ...base, text: "|| -- ~~ ## ** // \\\\ ^^ ".repeat(20) + "ab", tokens: 120 })).toContain("garbled");
  });

  it("flags Hindi chunks that are not in Devanagari", () => {
    expect(flagChunk({ ...base, medium: "hi", text: "This page is in English. ".repeat(20), tokens: 120 })).toContain("wrong_script");
  });

  it("ignores the overlap when checking", () => {
    const text = "  " + "जैव प्रक्रम में पोषण होता है। ".repeat(20);
    expect(flagChunk({ overlap_chars: 2, medium: "hi", text, tokens: 120 })).toEqual([]);
  });
});
