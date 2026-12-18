import path from "node:path";
import Database from "better-sqlite3";
import type { SearchFilters } from "./types";

let db: Database.Database | null = null;

export function indexDir(): string {
  return process.env.INDEX_DIR ?? path.join(process.cwd(), "data", "index");
}

/** Read-only handle on the keyword index (built by `npm run ingest`). */
export function searchDb(): Database.Database {
  db ??= new Database(path.join(indexDir(), "fts.sqlite"), { readonly: true, fileMustExist: true });
  return db;
}

/** Every book in the index (code, class, subject), for resolving hints like "Physics Part 1". */
export function listBooks(): { book_code: string; class: number; subject: string }[] {
  return searchDb().prepare("SELECT DISTINCT book_code, class, subject FROM chunks").all() as {
    book_code: string;
    class: number;
    subject: string;
  }[];
}

/** SQL WHERE fragment and parameters for the filters, on table alias `c`. */
export function filterSql(f: SearchFilters = {}): { where: string; params: Record<string, unknown> } {
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};
  const inList = (col: string, key: string, values?: (string | number)[]) => {
    if (!values?.length) return;
    const names = values.map((v, i) => {
      params[`${key}${i}`] = v;
      return `@${key}${i}`;
    });
    clauses.push(`c.${col} IN (${names.join(", ")})`);
  };
  inList("class", "cls", f.classes);
  inList("subject", "sub", f.subjects);
  inList("medium", "med", f.media);
  inList("book_code", "book", f.book_codes);
  if (f.chapter != null) {
    clauses.push("c.chapter = @chapter");
    params.chapter = f.chapter;
  }
  return { where: clauses.length ? clauses.join(" AND ") : "1", params };
}
