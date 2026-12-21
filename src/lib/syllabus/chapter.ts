import { searchDb } from "../search/db";
import { loadCatalog, type CatalogBook } from "./catalog";
import { chapterPdfUrl, publisherOf } from "./pdf";

export interface ChapterPage {
  /** First page of this run of text, as printed in the book (null if unknown). */
  page_start: number | null;
  page_end: number | null;
  /** Text of the passage without the overlap repeated from the previous passage. */
  text: string;
}

export interface ChapterView {
  cls: number;
  subject: string;
  book: CatalogBook;
  chapter: number;
  title: string;
  quality: string;
  passages: ChapterPage[];
  prev: number | null;
  next: number | null;
  /** The same chapter in the other-language edition, if there is one. */
  pair: { book_code: string; title: string; medium: string } | null;
  pdfUrl: string;
  publisher: "NCERT" | "CBSE";
}

/** A chapter's text in reading order, from the search index. Returns null for an unknown book or chapter. */
export function loadChapter(bookCode: string, chapter: number): ChapterView | null {
  const catalog = loadCatalog();
  for (const cls of ["10", "12"] as const) {
    for (const s of catalog[cls]) {
      const book = s.books.find((b) => b.book_code === bookCode);
      if (!book) continue;
      const idx = book.chapters.findIndex((c) => c.chapter === chapter);
      if (idx < 0) return null;
      const rows = searchDb()
        .prepare(
          "SELECT page_start, page_end, text, overlap_chars, quality FROM chunks WHERE book_code = ? AND chapter = ? ORDER BY id",
        )
        .all(bookCode, chapter) as { page_start: number | null; page_end: number | null; text: string; overlap_chars: number; quality: string }[];
      const pairBook = book.pair_book_code ? s.books.find((b) => b.book_code === book.pair_book_code) : undefined;
      const pairChapter = pairBook?.chapters.find((c) => c.chapter === chapter);
      return {
        cls: Number(cls),
        subject: s.name,
        book,
        chapter,
        title: book.chapters[idx].title,
        quality: rows[0]?.quality ?? "ok",
        passages: rows.map((r) => ({ page_start: r.page_start, page_end: r.page_end, text: r.text.slice(r.overlap_chars).trim() })),
        prev: idx > 0 ? book.chapters[idx - 1].chapter : null,
        next: idx < book.chapters.length - 1 ? book.chapters[idx + 1].chapter : null,
        pair: pairBook && pairChapter ? { book_code: pairBook.book_code, title: pairChapter.title, medium: pairBook.medium } : null,
        pdfUrl: chapterPdfUrl(bookCode, chapter, publisherOf(bookCode) === "CBSE" ? rows[0]?.page_start : null),
        publisher: publisherOf(bookCode),
      };
    }
  }
  return null;
}
