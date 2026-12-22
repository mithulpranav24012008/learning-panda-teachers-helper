import { searchDb } from "../search/db";
import { appDb } from "../app-db";
import { ftsMatch } from "../search/query-terms";

/** A book-back question or worked example (data from scripts/ingest/questions.py + build-questions.ts). */
export interface BookQuestion {
  id: string;
  kind: "exercise" | "example";
  book_code: string;
  book_title: string;
  class: number;
  subject: string;
  medium: string;
  chapter: number;
  chapter_title: string;
  exercise: string;
  number: string;
  page: number | null;
  text: string;
  /** Worked examples: the book's own solution. */
  book_solution: string | null;
}

export interface QuestionFilters {
  q?: string;
  /** "book_code:chapter" keys allowed (the teacher's chapters); empty = none. */
  chapters?: string[];
  chapter?: string;
  kind?: "exercise" | "example";
  limit?: number;
  offset?: number;
}

const COLS = "q.id, q.kind, q.book_code, q.book_title, q.class, q.subject, q.medium, q.chapter, q.chapter_title, q.exercise, q.number, q.page, q.text, q.book_solution";

/** Questions matching the filters: by relevance when there is a search, else in book order. */
export function searchQuestions(f: QuestionFilters): { items: BookQuestion[]; total: number } {
  const where: string[] = [];
  const params: Record<string, unknown> = {};
  const scope = f.chapter ? [f.chapter] : (f.chapters ?? []);
  if (!scope.length) return { items: [], total: 0 };
  where.push(`(q.book_code || ':' || q.chapter) IN (${scope.map((_, i) => `@c${i}`).join(", ")})`);
  scope.forEach((c, i) => (params[`c${i}`] = c));
  if (f.kind) {
    where.push("q.kind = @kind");
    params.kind = f.kind;
  }
  const match = f.q?.trim() ? (ftsMatch(f.q.trim()) ?? "") : "";
  const from = match ? "questions_fts f JOIN questions q ON q.rowid = f.rowid" : "questions q";
  if (match) {
    where.push("questions_fts MATCH @match");
    params.match = match;
  }
  const sql = `FROM ${from} WHERE ${where.join(" AND ")}`;
  const order = match ? "ORDER BY bm25(questions_fts, 5.0, 1.0, 2.0, 2.0)" : "ORDER BY q.book_code, q.chapter, q.kind DESC, q.rowid";
  const total = (searchDb().prepare(`SELECT COUNT(*) AS n ${sql}`).get(params) as { n: number }).n;
  const items = searchDb()
    .prepare(`SELECT ${COLS} ${sql} ${order} LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit: Math.min(f.limit ?? 20, 50), offset: f.offset ?? 0 }) as BookQuestion[];
  return { items, total };
}

export function getQuestion(id: string): BookQuestion | null {
  return (searchDb().prepare(`SELECT ${COLS} FROM questions q WHERE q.id = ?`).get(id) as BookQuestion | undefined) ?? null;
}

/** The printed answers section of a book (Maths, Science, Physics, Chemistry), for checking solutions. */
export function bookAnswers(bookCode: string): string {
  const rows = searchDb().prepare("SELECT text FROM chunks WHERE book_code = ? AND part = 'answers' ORDER BY id").all(bookCode) as { text: string }[];
  return rows.map((r) => r.text).join("\n").slice(0, 30_000);
}

// ----- Saved solutions (shared by all teachers: a solution does not depend on who asked) -----

export type SolutionStatus = "matches_book" | "verified" | "needs_review";

export interface Solution {
  question_id: string;
  language: "en" | "hi" | "ta";
  steps: { part: string; lines: string[] }[];
  final_answer: string;
  status: SolutionStatus;
  /** What the checks found, for the teacher. */
  check_note: string;
  model: string;
  created_at: string;
}

function table() {
  const db = appDb();
  db.exec(`CREATE TABLE IF NOT EXISTS question_solutions (
    question_id TEXT NOT NULL,
    language TEXT NOT NULL,
    solution TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (question_id, language)
  )`);
  return db;
}

export function savedSolution(questionId: string, language: string): Solution | null {
  const r = table().prepare("SELECT solution, created_at FROM question_solutions WHERE question_id = ? AND language = ?").get(questionId, language) as
    | { solution: string; created_at: string }
    | undefined;
  return r ? { ...(JSON.parse(r.solution) as Solution), created_at: r.created_at } : null;
}

export function saveSolution(s: Omit<Solution, "created_at">): void {
  table().prepare("INSERT OR REPLACE INTO question_solutions (question_id, language, solution) VALUES (?, ?, ?)").run(s.question_id, s.language, JSON.stringify(s));
}

/** The answer to show: in the teacher's language, else in the book's language (prepared in advance). */
export function readySolution(q: Pick<BookQuestion, "id" | "medium">, language: string): Solution | null {
  return savedSolution(q.id, language) ?? savedSolution(q.id, q.medium === "hi" || q.medium === "sa" ? "hi" : "en");
}

/** Which of these questions already have a saved solution in this language. */
export function solvedIds(ids: string[], language: string): Set<string> {
  if (!ids.length) return new Set();
  const rows = table().prepare(`SELECT question_id FROM question_solutions WHERE language = ? AND question_id IN (${ids.map(() => "?").join(",")})`).all(language, ...ids) as { question_id: string }[];
  return new Set(rows.map((r) => r.question_id));
}
