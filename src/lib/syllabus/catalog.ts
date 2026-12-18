import fs from "node:fs";
import path from "node:path";
import { indexDir } from "../search/db";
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

let cache: { mtime: number; catalog: Catalog } | null = null;

function booksFile() {
  return path.join(indexDir(), "..", "processed", "books.json");
}

/** Classes → subjects → books → chapters, from data/processed/books.json (written by `npm run ingest`). */
export function loadCatalog(): Catalog {
  const file = booksFile();
  const mtime = fs.statSync(file).mtimeMs;
  if (cache?.mtime === mtime) return cache.catalog;
  const books = JSON.parse(fs.readFileSync(file, "utf8")) as BookEntry[];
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
  cache = { mtime, catalog };
  return catalog;
}
