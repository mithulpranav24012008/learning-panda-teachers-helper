import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { loadCatalog } from "@/lib/syllabus/catalog";
import { PageShell } from "@/components/page-shell";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "Syllabus · Panda Teacher Companion" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/** Every Class 10 or 12 book and chapter in the library; each chapter opens the workspace pre-set to it. */
export default async function SyllabusPage({ searchParams }: { searchParams: SearchParams }) {
  const teacher = await requireTeacher("/syllabus");
  await connection();
  const sp = await searchParams;
  const cls = sp.class === "12" ? "12" : "10";
  const catalog = loadCatalog();
  const subjects = catalog[cls];
  const chapterCount = subjects.reduce((n, s) => n + s.books.reduce((m, b) => m + b.chapters.length, 0), 0);

  return (
    <PageShell
      lang={teacherLang(teacher.id)}
      teacher={teacher.name}
      title="Syllabus"
      intro={`Every NCERT book for Class ${cls} in our library (English and Hindi medium): ${subjects.length} subjects, ${chapterCount} chapters. Pick a chapter to read it and make a teaching kit for it.`}
    >
      <nav aria-label="Class" className="flex gap-2">
        {(["10", "12"] as const).map((c) => (
          <Link
            key={c}
            href={`/syllabus?class=${c}`}
            aria-current={cls === c ? "page" : undefined}
            className={`rounded-pill border px-5 py-2 font-semibold ${cls === c ? "border-brand bg-brand-tint text-brand" : "border-line hover:border-brand"}`}
          >
            Class {c}
          </Link>
        ))}
      </nav>

      <div className="flex flex-col gap-4">
        {subjects.map((s) => (
          <details key={s.name} className="group rounded-card border border-card-border bg-card shadow-card" open={subjects.length <= 4}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
              <span className="font-display text-lg font-bold text-ink">{s.name}</span>
              <span className="text-sm text-muted">
                {s.books.length} {s.books.length === 1 ? "book" : "books"} <span aria-hidden className="ml-1 inline-block transition-transform group-open:rotate-90">›</span>
              </span>
            </summary>
            <div className="grid gap-5 border-t border-line px-5 py-4 md:grid-cols-2">
              {s.books.map((b) => (
                <section key={b.book_code} className="min-w-0" lang={b.medium} dir={b.medium === "ur" ? "rtl" : undefined}>
                  <h3 className="font-semibold text-ink">
                    {b.title} <span className="text-sm font-normal text-muted">· {b.medium === "hi" ? "हिन्दी माध्यम" : b.medium === "sa" ? "संस्कृत" : b.medium === "ur" ? "اردو میڈیم · Urdu medium" : b.medium === "fr" ? "Français · CBSE book" : "English medium"}</span>
                  </h3>
                  <ol className="mt-2 flex flex-col gap-1">
                    {b.chapters.map((c) => (
                      <li key={c.chapter}>
                        <Link
                          href={`/syllabus/${b.book_code}/${c.chapter}`}
                          className="flex gap-2 rounded-lg px-2 py-1 text-sm hover:bg-brand-tint"
                        >
                          <span className="w-6 shrink-0 text-right text-muted">{c.chapter}</span>
                          <span className="min-w-0">{c.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          </details>
        ))}
      </div>
    </PageShell>
  );
}
