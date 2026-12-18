import { describe, expect, it } from "vitest";
import { cleanTitle, isBogusTitle, pairBookCode, resolveTitle } from "@/lib/syllabus/titles";

describe("pairBookCode", () => {
  const known = new Set(["jesc1", "jhsc1", "leph1", "lhph1", "lehe1", "lehh1", "lecs1"]);

  it("pairs English and Hindi editions by code", () => {
    expect(pairBookCode("jesc1", known)).toBe("jhsc1");
    expect(pairBookCode("jhsc1", known)).toBe("jesc1");
    expect(pairBookCode("leph1", known)).toBe("lhph1");
  });

  it("handles Home Science, which breaks the pattern", () => {
    expect(pairBookCode("lehe1", known)).toBe("lehh1");
    expect(pairBookCode("lehh1", known)).toBe("lehe1");
  });

  it("returns null when there is no edition in the other language", () => {
    expect(pairBookCode("lecs1", known)).toBeNull();
    expect(pairBookCode("khsr2", known)).toBeNull();
  });
});

describe("cleanTitle", () => {
  it("removes markup and the word CHAPTER", () => {
    expect(cleanTitle("_{CHAPTER}5")).toBe("");
    expect(cleanTitle("CHAPTER PRINCIPLES OF MANAGEMENT")).toBe("Principles of Management");
  });

  it("title-cases all-caps English", () => {
    expect(cleanTitle("PAIR OF LINEAR EQUATIONS IN TWO VARIABLES")).toBe("Pair of Linear Equations in Two Variables");
  });

  it("strips leading and trailing numbers", () => {
    expect(cleanTitle("2 Lost Spring")).toBe("Lost Spring");
    expect(cleanTitle("Security Aspects 12")).toBe("Security Aspects");
  });

  it("keeps Hindi titles as written", () => {
    expect(cleanTitle("संघवाद अध्याय 2")).toBe("संघवाद");
    expect(cleanTitle("जैव प्रक्रम")).toBe("जैव प्रक्रम");
  });

  it("handles empty input", () => {
    expect(cleanTitle(null)).toBe("");
    expect(cleanTitle("   ")).toBe("");
  });
});

describe("isBogusTitle", () => {
  it("rejects section labels and body text", () => {
    expect(isBogusTitle("Before You Read", "en")).toBe(true);
    expect(isBogusTitle("उद्देश्य", "hi")).toBe(true);
    expect(isBogusTitle("rose to become one of the most distinguished", "en")).toBe(true);
  });

  it("rejects non-Devanagari titles in Hindi books", () => {
    expect(isBogusTitle("TEWEOLEUR°", "hi")).toBe(true);
    expect(isBogusTitle("INDIA", "hi")).toBe(true);
  });

  it("accepts real titles", () => {
    expect(isBogusTitle("Electricity", "en")).toBe(false);
    expect(isBogusTitle("जैव प्रक्रम", "hi")).toBe(false);
  });
});

describe("resolveTitle", () => {
  it("prefers a curated override", () => {
    const t = resolveTitle({ book_code: "jesc1", chapter: 3, medium: "en", raw: "Metals and Non-metals I" }, { "jesc1:3": "Metals and Non-metals" });
    expect(t).toBe("Metals and Non-metals");
  });

  it("falls back to the paired English title for a Hindi chapter with no title", () => {
    const t = resolveTitle({ book_code: "lhch1", chapter: 2, medium: "hi", raw: "उद्देश्य", pair_title: "Electrochemistry" }, {});
    expect(t).toBe("अध्याय 2 (Electrochemistry)");
  });

  it("falls back to the chapter number when nothing else is known", () => {
    expect(resolveTitle({ book_code: "lhar1", chapter: 7, medium: "hi", raw: "" }, {})).toBe("अध्याय 7");
    expect(resolveTitle({ book_code: "x", chapter: 4, medium: "en", raw: "Prose" }, {})).toBe("Chapter 4");
  });
});
