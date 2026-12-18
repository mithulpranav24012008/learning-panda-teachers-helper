import { describe, expect, it } from "vitest";
import { closestWord, editDistance } from "@/lib/search/spell";

const vocabOf = (words: Record<string, number>) => {
  const has = new Set(Object.keys(words));
  const byLength = new Map<number, { term: string; chars: string[]; cnt: number }[]>();
  for (const [term, cnt] of Object.entries(words)) {
    const chars = [...term];
    byLength.set(chars.length, [...(byLength.get(chars.length) ?? []), { term, chars, cnt }]);
  }
  return { has, byLength };
};

describe("editDistance", () => {
  it("counts insertions, deletions and substitutions on code points", () => {
    expect(editDistance([..."kitten"], [..."sitting"], 5)).toBe(3);
    expect(editDistance([..."संघवात"], [..."संघवाद"], 2)).toBe(1);
    expect(editDistance([..."same"], [..."same"], 1)).toBe(0);
  });

  it("gives up early past the limit", () => {
    expect(editDistance([..."abcdef"], [..."uvwxyz"], 1)).toBe(2);
  });
});

describe("closestWord", () => {
  const v = vocabOf({ photosynthesis: 40, refraction: 90, reflection: 80, संघवाद: 30, संवाद: 5, electricity: 120 });

  it("corrects English and Hindi typos", () => {
    expect(closestWord("photosintesis", v)).toBe("photosynthesis");
    expect(closestWord("refrection", v)).toBe("refraction");
    expect(closestWord("संघवात", v)).toBe("संघवाद");
  });

  it("leaves real words and short words alone", () => {
    expect(closestWord("electricity", v)).toBeNull();
    expect(closestWord("lite", v)).toBeNull();
  });

  it("does not guess when nothing is close", () => {
    expect(closestWord("photography", v)).toBeNull();
  });

  it("prefers the more frequent word on a tie", () => {
    const tie = vocabOf({ abcdeg: 3, abcdeh: 50 });
    expect(closestWord("abcdef", tie)).toBe("abcdeh");
  });
});
