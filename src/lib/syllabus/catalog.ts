import { many } from "../db";
import type { BookEntry, Medium } from "./types";

export interface CatalogChapter {
  chapter: number;
  title: string;
  pair_title: string | null;
}

export interface CatalogBook {
  book_code: string;
  title: string;
  medium: Medium;
  pair_book_code: string | null;
  chapters: CatalogChapter[];
}

export interface CatalogSubject {
  name: string;
  books: CatalogBook[];
}

export type Catalog = Record<"10" | "12", CatalogSubject[]>;

let cache: { at: number; catalog: Catalog; books: BookEntry[] } | null = null;
const TTL_MS = 10 * 60_000;

/** A book's title from the catalog once it has been loaded (null before that). */
export function cachedBookTitle(bookCode: string): string | null {
  return cache?.books.find((b) => b.book_code === bookCode)?.title ?? null;
}

/** Every book entry as in data/processed/books.json, from the catalog_books table (cached for 10 minutes). */
export async function loadBooks(): Promise<BookEntry[]> {
  return (await load()).books;
}

/** Classes → subjects → books → chapters, from the catalog_books table (loaded by scripts/db/load-content.ts). */
export async function loadCatalog(): Promise<Catalog> {
  return (await load()).catalog;
}

async function load(): Promise<{ catalog: Catalog; books: BookEntry[] }> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache;
  const books = (await many<{ entry: BookEntry | string }>("SELECT entry FROM catalog_books ORDER BY sort")).map((r) =>
    typeof r.entry === "string" ? (JSON.parse(r.entry) as BookEntry) : r.entry,
  );
  if (!books.length) throw new Error("The book catalog is empty: run `npm run db:load`.");
  const catalog: Catalog = { "10": [], "12": [] };
  for (const cls of ["10", "12"] as const) {
    const subjects = new Map<string, CatalogBook[]>();
    for (const b of books.filter((x) => String(x.class) === cls)) {
      const chapters = b.chapters
        .filter((c) => c.part === "chapter" && c.chapter != null)
        .map((c) => ({ chapter: c.chapter!, title: c.title, pair_title: c.pair_title }))
        .sort((a, z) => a.chapter - z.chapter);
      if (!chapters.length) continue;
      const list = subjects.get(b.subject) ?? [];
      list.push({ book_code: b.book_code, title: b.title, medium: b.medium, pair_book_code: b.pair_book_code, chapters });
      subjects.set(b.subject, list);
    }
    catalog[cls] = [...subjects.entries()]
      .map(([name, list]) => ({ name, books: list.sort((a, z) => a.medium.localeCompare(z.medium) || a.book_code.localeCompare(z.book_code)) }))
      .sort((a, z) => a.name.localeCompare(z.name));
  }
  cache = { at: Date.now(), catalog, books };
  return cache;
}
