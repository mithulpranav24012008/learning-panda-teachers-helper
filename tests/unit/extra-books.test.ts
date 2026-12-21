import { describe, expect, it } from "vitest";
import { chapterPdfUrl, publisherOf } from "@/lib/syllabus/pdf";
import { isBogusTitle, pairBookCode, resolveTitle } from "@/lib/syllabus/titles";

describe("CBSE French book (jcfr1)", () => {
  it("links to CBSE's whole-book PDF at the cited page", () => {
    expect(publisherOf("jcfr1")).toBe("CBSE");
    expect(chapterPdfUrl("jcfr1", 8, 79)).toBe("https://cbseacademic.nic.in/web_material/doc/languages/Entre_Jeunes_class%20X.pdf#page=79");
    expect(chapterPdfUrl("jcfr1", null, 124)).toMatch(/#page=124$/);
  });

  it("keeps NCERT links as before", () => {
    expect(publisherOf("jesc1")).toBe("NCERT");
    expect(chapterPdfUrl("jesc1", 5, 3)).toBe("https://ncert.nic.in/textbook/pdf/jesc105.pdf#page=3");
    expect(chapterPdfUrl("jesc1", null, 3)).toBe("https://ncert.nic.in/textbooks.php");
  });

  it("accepts French titles and has no Hindi pair", () => {
    expect(isBogusTitle("Le plaisir de lire", "fr")).toBe(false);
    expect(resolveTitle({ book_code: "jcfr1", chapter: 3, medium: "fr", raw: "" }, {})).toBe("Leçon 3");
    expect(pairBookCode("jcfr1", new Set(["jcfr1", "jhfr1"]))).toBeNull();
  });
});
