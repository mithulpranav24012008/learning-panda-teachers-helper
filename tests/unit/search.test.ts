import { describe, expect, it } from "vitest";
import { ftsMatch, queryPhrases, queryTerms } from "@/lib/search/query-terms";
import { hintsToFilters, parseHints } from "@/lib/search/hints";
import { fuse } from "@/lib/search/hybrid";
import { firstHitRank, retrievalQuery } from "../../scripts/eval/retrieval";

describe("queryTerms", () => {
  it("drops English, Hindi and Hinglish filler", () => {
    expect(queryTerms("What is a chemical reaction?")).toEqual(["chemical", "reaction"]);
    expect(queryTerms("प्रकाश का अपवर्तन क्या है?")).toEqual(["प्रकाश", "अपवर्तन"]);
    expect(queryTerms("heredity kya hota hai")).toEqual(["heredity"]);
  });

  it("keeps Devanagari words whole, with their matras", () => {
    expect(queryTerms("जैव-विविधता से क्या अभिप्राय है?")).toEqual(["जैव", "विविधता"]);
  });

  it("keeps numbers", () => {
    expect(queryTerms("V = 12 V and I = 2 A")).toContain("12");
  });
});

describe("ftsMatch", () => {
  it("quotes and ORs terms, with prefix match for longer English words", () => {
    expect(ftsMatch("electricity and magnetism")).toBe('"electricity"* OR "magnetism"*');
    expect(ftsMatch("ohms law")).toBe('"ohms" OR "ohm" OR "law" OR "ohms law"');
    expect(ftsMatch("जैव प्रक्रम")).toBe('"जैव" OR "प्रक्रम" OR "जैव प्रक्रम"');
  });

  it("returns null when nothing is left to search", () => {
    expect(ftsMatch("what is it?")).toBeNull();
  });

  it("cannot be broken by quotes in the question", () => {
    expect(ftsMatch('the "rattrap" plot')).toBe('"rattrap"* OR "plot" OR "rattrap plot"');
  });
});

describe("parseHints", () => {
  it("reads class, subject, chapter and part", () => {
    const h = parseHints("Summarise Chapter 1 of Class 12 Physics Part 1");
    expect(h.classes).toEqual([12]);
    expect(h.chapter).toBe(1);
    expect(h.part).toBe(1);
    expect(h.subjects[0][12]).toBe("Physics");
  });

  it("reads Hindi hints, including Devanagari digits", () => {
    const h = parseHints("कक्षा १० विज्ञान के अध्याय 13 का सारांश");
    expect(h.classes).toEqual([10]);
    expect(h.chapter).toBe(13);
    expect(h.subjects.map((s) => s[10])).toEqual(["Science"]);
  });

  it("does not read 'विज्ञान' inside 'राजनीति विज्ञान' as Science", () => {
    expect(parseHints("राजनीति विज्ञान").subjects).toHaveLength(1);
  });

  it("treats 'in English' as a language request, not a subject", () => {
    expect(parseHints("Now give it in English").subjects).toEqual([]);
  });
});

describe("hintsToFilters", () => {
  const books = [
    { book_code: "leph1", class: 12, subject: "Physics" },
    { book_code: "leph2", class: 12, subject: "Physics" },
    { book_code: "jesc1", class: 10, subject: "Science" },
  ];

  it("maps a subject word to the right subject for the class", () => {
    expect(hintsToFilters(parseHints("physics question"), { classes: [10] }, books).subjects).toEqual(["Science"]);
    expect(hintsToFilters(parseHints("physics question"), { classes: [12] }, books).subjects).toEqual(["Physics"]);
  });

  it("uses the chapter only with a subject, and the part to pick the book", () => {
    expect(hintsToFilters(parseHints("questions from chapter 2"), {}, books).chapter).toBeUndefined();
    const f = hintsToFilters(parseHints("Chapter 1 of Class 12 Physics Part 1"), {}, books);
    expect(f).toMatchObject({ subjects: ["Physics"], chapter: 1, book_codes: ["leph1"] });
  });

  it("does not override what the teacher picked", () => {
    expect(hintsToFilters(parseHints("physics"), { classes: [12], subjects: ["Chemistry"] }, books).subjects).toEqual(["Chemistry"]);
  });
});

describe("fuse", () => {
  it("ranks chunks found by both retrievers above chunks found by one", () => {
    const out = fuse({
      keyword: [{ rowid: 1, id: "a" }, { rowid: 2, id: "b" }],
      vector: [{ rowid: 3, id: "c" }, { rowid: 2, id: "b" }],
    });
    expect(out[0].id).toBe("b");
    expect(out[0].ranks).toEqual({ keyword: 2, vector: 2 });
    expect(out.map((o) => o.id).sort()).toEqual(["a", "b", "c"]);
  });
});

describe("eval scoring", () => {
  const hit = (book_code: string, chapter: number | null, pair: string | null = null) => ({ book_code, chapter, pair_book_code: pair });

  it("counts the first hit in an expected chapter", () => {
    const expected = new Set(["jesc1:9"]);
    expect(firstHitRank([hit("leph2", 1), hit("jesc1", 9)], expected)).toBe(2);
    expect(firstHitRank([hit("leph2", 1)], expected)).toBe(0);
  });

  it("counts the other-language edition of the expected chapter", () => {
    expect(firstHitRank([hit("jhsc1", 9, "jesc1")], new Set(["jesc1:9"]))).toBe(1);
  });

  it("adds the earlier topic to follow-up questions", () => {
    expect(retrievalQuery({ query: "Make it simpler.", context: "after: Electricity kit" })).toBe("Electricity  Make it simpler.");
    expect(retrievalQuery({ query: "What is a cell?", context: null })).toBe("What is a cell?");
  });
});

describe("Hindi joiners and phrases", () => {
  it("treats a word written with a zero-width joiner the same as without", () => {
    expect(queryTerms("प्रकाश संश\u094D\u200Dलेषण")).toEqual(queryTerms("प्रकाश संश्लेषण"));
  });

  it("adds adjacent topic words as a phrase, skipping filler", () => {
    expect(queryPhrases("प्रकाश संश्लेषण क्या है")).toEqual(["प्रकाश संश्लेषण"]);
    expect(queryPhrases("What is the electric current?")).toEqual(["electric current"]);
    expect(ftsMatch("electric current")).toContain('"electric current"');
  });
});
