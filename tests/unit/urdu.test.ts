import { describe, expect, it } from "vitest";
import { filterSql } from "@/lib/search/db";
import { isBogusTitle, pairBookCode, resolveTitle } from "@/lib/syllabus/titles";

describe("Urdu books", () => {
  it("pairs Urdu-medium editions with the English edition", () => {
    const known = new Set(["jesc1", "jhsc1", "jusc1"]);
    expect(pairBookCode("jusc1", known)).toBe("jesc1");
    expect(pairBookCode("jesc1", known)).toBe("jhsc1"); // English keeps its Hindi pair
  });

  it("keeps Urdu out of searches unless asked for", () => {
    expect(filterSql({}).where).toContain("c.medium != 'ur'");
    expect(filterSql({ subjects: ["Urdu"] }).where).not.toContain("!= 'ur'");
    expect(filterSql({ book_codes: ["jusc1"] }).where).not.toContain("!= 'ur'");
    expect(filterSql({ includeUrdu: true }).where).not.toContain("!= 'ur'");
  });

  it("accepts Urdu titles and falls back to باب", () => {
    expect(isBogusTitle("نیا قانون", "ur")).toBe(false);
    expect(isBogusTitle("Chapter 2", "ur")).toBe(true);
    expect(resolveTitle({ book_code: "june1", chapter: 4, medium: "ur", raw: "" }, {})).toBe("باب 4");
  });
});
