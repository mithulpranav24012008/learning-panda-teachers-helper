/**
 * Add the book-back questions and worked examples (data/processed/questions.jsonl, from questions.py) to the
 * search database: a `questions` table and a `questions_fts` keyword index over the question, the book's
 * solution (examples), the chapter and the exercise. Runs after build-fts.ts (which recreates the file).
 *
 * Usage: npm run ingest:questions
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { FTS_DB, PROCESSED_DIR } from "./paths";
import { FTS_TOKENIZER } from "../../src/lib/search/fts-schema";

const FILE = path.join(PROCESSED_DIR, "questions.jsonl");
/** Entries that are not questions or repeat another (data/answers/exclude.json), and corrected question text where the extracted text was wrong (data/answers/question-fixes.json). */
const EXCLUDE = path.join(process.cwd(), "data", "answers", "exclude.json");
const FIXES = path.join(process.cwd(), "data", "answers", "question-fixes.json");

function readJson<T>(file: string, fallback: T): T {
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as T) : fallback;
}

function main() {
  if (!fs.existsSync(FILE)) throw new Error("Run `python3 -I scripts/ingest/questions.py` first.");
  if (!fs.existsSync(FTS_DB)) throw new Error("Run `npm run ingest:fts` first.");
  const ex = readJson<{ not_a_question?: string[]; duplicate?: string[] }>(EXCLUDE, {});
  const skip = new Set([...(ex.not_a_question ?? []), ...(ex.duplicate ?? [])]);
  const fixes = readJson<Record<string, string>>(FIXES, {});
  const rows = fs
    .readFileSync(FILE, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((r) => !skip.has(r.id))
    .map((r) => (typeof fixes[r.id] === "string" && fixes[r.id].trim() ? { ...r, text: fixes[r.id].trim() } : r));
  const db = new Database(FTS_DB);
  db.exec(`
    DROP TABLE IF EXISTS questions_fts;
    DROP TABLE IF EXISTS questions;
    CREATE TABLE questions (
      rowid INTEGER PRIMARY KEY,
      id TEXT UNIQUE NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('exercise', 'example')),
      book_code TEXT NOT NULL,
      book_title TEXT NOT NULL,
      class INTEGER NOT NULL,
      subject TEXT NOT NULL,
      medium TEXT NOT NULL,
      chapter INTEGER NOT NULL,
      chapter_title TEXT NOT NULL,
      exercise TEXT NOT NULL,
      number TEXT NOT NULL,
      page INTEGER,
      text TEXT NOT NULL,
      book_solution TEXT
    );
    CREATE INDEX questions_place ON questions(book_code, chapter);
    CREATE VIRTUAL TABLE questions_fts USING fts5(text, book_solution, chapter_title, exercise, content='questions', content_rowid='rowid', tokenize="${FTS_TOKENIZER}");
  `);
  const insert = db.prepare(`INSERT INTO questions (id, kind, book_code, book_title, class, subject, medium, chapter, chapter_title, exercise, number, page, text, book_solution)
    VALUES (@id, @kind, @book_code, @book_title, @class, @subject, @medium, @chapter, @chapter_title, @exercise, @number, @page, @text, @book_solution)`);
  db.transaction(() => {
    for (const r of rows) insert.run({ book_solution: null, ...r });
  })();
  db.exec("INSERT INTO questions_fts(questions_fts) VALUES ('rebuild')");
  const n = (db.prepare("SELECT kind, COUNT(*) AS n FROM questions GROUP BY kind").all() as { kind: string; n: number }[]).map((r) => `${r.n} ${r.kind}s`).join(", ");
  console.log(`Indexed ${n} → ${FTS_DB}`);
  db.close();
}

main();
