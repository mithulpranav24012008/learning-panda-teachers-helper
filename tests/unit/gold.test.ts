import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseChapters, parseQuestionSet, splitContext } from "../../scripts/eval/build-gold";

describe("parseChapters", () => {
  it("reads single and paired-language chapters", () => {
    expect(parseChapters("jesc1:ch09")).toEqual([{ book_code: "jesc1", chapter: 9 }]);
    expect(parseChapters("jhsc1:ch09 / jesc1:ch09")).toEqual([
      { book_code: "jhsc1", chapter: 9 },
      { book_code: "jesc1", chapter: 9 },
    ]);
  });

  it("carries the book code into '+ chNN' and ranges", () => {
    expect(parseChapters("jesc1:ch11 + ch12")).toEqual([
      { book_code: "jesc1", chapter: 11 },
      { book_code: "jesc1", chapter: 12 },
    ]);
    expect(parseChapters("jess1:ch01 or legy2:ch03–05").map((c) => `${c.book_code}:${c.chapter}`)).toEqual([
      "jess1:1",
      "legy2:3",
      "legy2:4",
      "legy2:5",
    ]);
  });

  it("returns nothing for out-of-scope rows", () => {
    expect(parseChapters("—")).toEqual([]);
  });
});

describe("splitContext", () => {
  it("separates a follow-up's earlier turn", () => {
    expect(splitContext("[after: Electricity kit] Make it simpler.")).toEqual({ context: "after: Electricity kit", query: "Make it simpler." });
    expect(splitContext("What is a chemical reaction?")).toEqual({ context: null, query: "What is a chemical reaction?" });
  });
});

describe("the real question set", () => {
  const md = fs.readFileSync(path.resolve(__dirname, "../../eval/test-questions.md"), "utf8");
  const rows = parseQuestionSet(md);

  it("has 345 rows, 115 per language, 23 families", () => {
    expect(rows).toHaveLength(345);
    for (const lang of ["en", "hi", "hinglish"]) expect(rows.filter((r) => r.lang === lang)).toHaveLength(115);
    expect(new Set(rows.map((r) => r.family)).size).toBe(23);
  });

  it("gives every KIT row at least one expected chapter", () => {
    const missing = rows.filter((r) => r.expected_behaviour.startsWith("KIT") && r.expected_chapters.length === 0);
    expect(missing.map((r) => r.id)).toEqual([]);
  });

  it("keeps escaped pipes inside a cell", () => {
    const row = rows.find((r) => r.id === "F03-09")!;
    expect(row.check).toContain("|A|");
  });
});
