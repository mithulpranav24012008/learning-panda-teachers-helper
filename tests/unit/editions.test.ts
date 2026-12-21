import { describe, expect, it } from "vitest";
import { booksForLanguage } from "@/lib/syllabus/editions";

const book = (book_code: string, medium: string, pair_book_code: string | null = null) => ({ book_code, medium, pair_book_code });

describe("one edition per book in the teacher's language", () => {
  const accountancy = [book("leac1", "en", "lhac1"), book("leac2", "en", "lhac2"), book("leca1", "en"), book("lhac1", "hi", "leac1"), book("lhac2", "hi", "leac2")];

  it("shows the English edition for English, Tamil and both", () => {
    for (const l of ["en", "ta", "both", undefined]) expect(booksForLanguage(accountancy, l).map((b) => b.book_code)).toEqual(["leac1", "leac2", "leca1"]);
  });

  it("shows the Hindi edition for Hindi, keeping a book that has no Hindi edition", () => {
    expect(booksForLanguage(accountancy, "hi").map((b) => b.book_code)).toEqual(["leca1", "lhac1", "lhac2"]);
  });

  it("keeps books that exist in one language only", () => {
    expect(booksForLanguage([book("jhks1", "hi"), book("jhkr1", "hi")], "en").map((b) => b.book_code)).toEqual(["jhks1", "jhkr1"]);
    expect(booksForLanguage([book("jhsk1", "sa"), book("jcfr1", "fr")], "hi")).toHaveLength(2);
  });
});
