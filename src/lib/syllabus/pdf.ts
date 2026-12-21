/**
 * Where a book's official PDF lives. NCERT books have one PDF per chapter on ncert.nic.in
 * (page numbers are positions in that chapter PDF). A few prescribed books are CBSE's own, one PDF for the
 * whole book on cbseacademic.nic.in (page numbers are positions in that PDF).
 */
export const CBSE_BOOKS: Record<string, { pdf: string }> = {
  jcfr1: { pdf: "https://cbseacademic.nic.in/web_material/doc/languages/Entre_Jeunes_class%20X.pdf" },
};

export function publisherOf(bookCode: string): "NCERT" | "CBSE" {
  return CBSE_BOOKS[bookCode] ? "CBSE" : "NCERT";
}

/** The PDF for a chapter, opened at `page` when given. */
export function chapterPdfUrl(bookCode: string, chapter: number | null, page?: number | null): string {
  const cbse = CBSE_BOOKS[bookCode];
  if (cbse) return page != null ? `${cbse.pdf}#page=${page}` : cbse.pdf;
  if (chapter == null) return "https://ncert.nic.in/textbooks.php";
  return `https://ncert.nic.in/textbook/pdf/${bookCode}${String(chapter).padStart(2, "0")}.pdf${page != null ? `#page=${page}` : ""}`;
}
