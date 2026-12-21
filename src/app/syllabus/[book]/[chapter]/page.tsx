import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { loadChapter } from "@/lib/syllabus/chapter";
import { PageShell } from "@/components/page-shell";
import { BookText } from "@/components/book-text";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "Chapter · Panda Teacher Companion" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

const pageLabel = (a: number | null, b: number | null) => (a == null ? null : b && b !== a ? `Pages ${a}–${b}` : `Page ${a}`);

/** A chapter of an NCERT book, page by page, with a shortcut to make a teaching kit for it. */
export default async function ChapterReader({ params }: { params: Promise<{ book: string; chapter: string }> }) {
  const teacher = await requireTeacher("/syllabus");
  await connection();
  const { book, chapter } = await params;
  if (!/^[a-z]{4,5}\d$/.test(book) || !/^\d{1,2}$/.test(chapter)) notFound();
  const view = loadChapter(book, Number(chapter));
  if (!view) notFound();

  // Kits are written in English or Hindi from here; Urdu and Sanskrit chapters open an English kit
  // unless the book is Hindi or Sanskrit (Devanagari).
  const lang = view.book.medium === "hi" || view.book.medium === "sa" ? "hi" : "en";
  const kitHref = `/?class=${view.cls}&subject=${encodeURIComponent(view.subject)}&chapter=${view.book.book_code}:${view.chapter}${lang === "hi" ? "&lang=hi" : ""}`;
  // Show a page label only where the page changes.
  const labels = view.passages.map((p) => pageLabel(p.page_start, p.page_end));
  // An anchor (#page-N) at the first passage that contains each page, so a source can link to its exact page.
  const seen = new Set<number>();
  const anchors = view.passages.map((p) => {
    const out: number[] = [];
    if (p.page_start == null) return out;
    for (let n = p.page_start; n <= (p.page_end ?? p.page_start); n++) {
      if (seen.has(n)) continue;
      seen.add(n);
      out.push(n);
    }
    return out;
  });

  return (
    <PageShell
      lang={teacherLang(teacher.id)}
      teacher={teacher.name}
      title={`${view.chapter}. ${view.title}`}
      intro={
        <>
          Class {view.cls} · {view.subject}{view.book.title !== view.subject ? ` · ${view.book.title}` : ""} ·{" "}
          <Link href={`/syllabus?class=${view.cls}`} className="text-brand underline underline-offset-2 hover:decoration-2">All chapters</Link>
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
        <Link href={kitHref} className="btn-primary rounded-pill px-5 py-2.5 font-bold text-on-brand shadow-card">
          {lang === "hi" ? "इस अध्याय की टीचिंग किट बनाइए" : "Make a teaching kit for this chapter"}
        </Link>
        <a href={view.pdfUrl} target="_blank" rel="noreferrer" className="rounded-pill border border-line bg-card px-5 py-2.5 font-semibold hover:border-brand">
          {lang === "hi" ? `${view.publisher} PDF खोलें ↗` : `Open the ${view.publisher} PDF ↗`}
        </a>
        {view.pair && (
          <Link href={`/syllabus/${view.pair.book_code}/${view.chapter}`} className="rounded-pill border border-line bg-card px-5 py-2.5 font-semibold hover:border-brand">
            {view.pair.medium === "hi" ? "हिन्दी में पढ़ें" : view.pair.medium === "ur" ? "اردو میں پڑھیں" : "Read in English"}
          </Link>
        )}
      </div>

      {view.quality !== "ok" && (
        <p className="rounded-xl border border-warning/40 bg-warning/5 px-4 py-3 text-sm">
          This chapter was read from scanned pages (OCR), so the text below may contain recognition errors. The {view.publisher} PDF has the original.
        </p>
      )}

      <article lang={view.book.medium} dir={view.book.medium === "ur" ? "rtl" : undefined} className="rounded-card border border-card-border bg-card px-5 py-4 shadow-card sm:px-8">
        {view.passages.length === 0 && <p className="py-6 text-muted">No text is available for this chapter. Open the {view.publisher} PDF instead.</p>}
        {view.passages.map((p, i) => {
          const label = labels[i];
          const show = Boolean(label) && label !== labels.slice(0, i).findLast(Boolean);
          return (
            <section key={i} aria-label={label ?? undefined}>
              {anchors[i].map((n) => (
                <span key={n} id={`page-${n}`} className="block scroll-mt-24" aria-hidden />
              ))}
              {show && <p className="mt-6 border-t border-line pt-3 text-xs font-bold uppercase tracking-wide text-muted first:mt-2 first:border-0 first:pt-0">{label}</p>}
              <BookText text={p.text} />
            </section>
          );
        })}
      </article>

      <nav aria-label="Chapters" className="flex flex-wrap justify-between gap-3">
        {view.prev != null ? (
          <Link href={`/syllabus/${view.book.book_code}/${view.prev}`} className="rounded-pill border border-line bg-card px-5 py-2.5 font-semibold hover:border-brand">← Chapter {view.prev}</Link>
        ) : <span />}
        {view.next != null && (
          <Link href={`/syllabus/${view.book.book_code}/${view.next}`} className="rounded-pill border border-line bg-card px-5 py-2.5 font-semibold hover:border-brand">Chapter {view.next} →</Link>
        )}
      </nav>
      <p className="text-xs text-muted">Text © NCERT, extracted from the official textbook PDFs for teaching use.</p>
    </PageShell>
  );
}
