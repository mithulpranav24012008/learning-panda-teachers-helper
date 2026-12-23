import { many, one } from "../db";
import { tsQuery } from "../search/query-terms";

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
export async function searchQuestions(f: QuestionFilters): Promise<{ items: BookQuestion[]; total: number }> {
  const scope = f.chapter ? [f.chapter] : (f.chapters ?? []);
  if (!scope.length) return { items: [], total: 0 };
  const params: unknown[] = [scope];
  const where = ["(q.book_code || ':' || q.chapter) = ANY($1::text[])"];
  if (f.kind) {
    params.push(f.kind);
    where.push(`q.kind = $${params.length}`);
  }
  const match = f.q?.trim() ? (tsQuery(f.q.trim()) ?? "") : "";
  let order = "ORDER BY q.book_code, q.chapter, q.kind DESC, q.rowid";
  if (match) {
    params.push(match);
    const m = `to_tsquery('simple', $${params.length})`;
    where.push(`q.tsv @@ ${m}`);
    // Question text weighs most, then the chapter and exercise names, then a worked example's solution.
    order = `ORDER BY ts_rank('{0, 0.2, 0.4, 1.0}', q.tsv, ${m}) DESC, q.rowid`;
  }
  const sql = `FROM questions q WHERE ${where.join(" AND ")}`;
  const total = (await one<{ n: number }>(`SELECT COUNT(*)::int AS n ${sql}`, params))!.n;
  const n = params.length;
  const items = await many<BookQuestion>(`SELECT ${COLS} ${sql} ${order} LIMIT $${n + 1} OFFSET $${n + 2}`, [
    ...params,
    Math.min(f.limit ?? 20, 50),
    f.offset ?? 0,
  ]);
  return { items, total };
}

export async function getQuestion(id: string): Promise<BookQuestion | null> {
  return one<BookQuestion>(`SELECT ${COLS} FROM questions q WHERE q.id = $1`, [id]);
}

/** The printed answers section of a book (Maths, Science, Physics, Chemistry), for checking solutions. */
export async function bookAnswers(bookCode: string): Promise<string> {
  const rows = await many<{ text: string }>("SELECT text FROM chunks WHERE book_code = $1 AND part = 'answers' ORDER BY id", [bookCode]);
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

export async function savedSolution(questionId: string, language: string): Promise<Solution | null> {
  const r = await one<{ solution: string; created_at: string }>(
    "SELECT solution, created_at FROM question_solutions WHERE question_id = $1 AND language = $2",
    [questionId, language],
  );
  return r ? { ...(JSON.parse(r.solution) as Solution), created_at: r.created_at } : null;
}

export async function saveSolution(s: Omit<Solution, "created_at">): Promise<void> {
  await many(
    `INSERT INTO question_solutions (question_id, language, solution) VALUES ($1, $2, $3)
     ON CONFLICT (question_id, language) DO UPDATE SET solution = excluded.solution, created_at = public.utc_now_text()`,
    [s.question_id, s.language, JSON.stringify(s)],
  );
}

/** The answer to show: in the teacher's language, else in the book's language (prepared in advance). */
export async function readySolution(q: Pick<BookQuestion, "id" | "medium">, language: string): Promise<Solution | null> {
  return (await savedSolution(q.id, language)) ?? (await savedSolution(q.id, q.medium === "hi" || q.medium === "sa" ? "hi" : "en"));
}

/** Saved answers for many questions at once (the Book questions page), by question id. */
export async function readySolutions(qs: Pick<BookQuestion, "id" | "medium">[], language: string): Promise<Map<string, Solution>> {
  const out = new Map<string, Solution>();
  if (!qs.length) return out;
  const rows = await many<{ question_id: string; language: string; solution: string; created_at: string }>(
    "SELECT question_id, language, solution, created_at FROM question_solutions WHERE question_id = ANY($1::text[])",
    [qs.map((q) => q.id)],
  );
  const by = new Map(rows.map((r) => [`${r.question_id}|${r.language}`, r]));
  for (const q of qs) {
    const r = by.get(`${q.id}|${language}`) ?? by.get(`${q.id}|${q.medium === "hi" || q.medium === "sa" ? "hi" : "en"}`);
    if (r) out.set(q.id, { ...(JSON.parse(r.solution) as Solution), created_at: r.created_at });
  }
  return out;
}

/** Which of these questions already have a saved solution in this language. */
export async function solvedIds(ids: string[], language: string): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await many<{ question_id: string }>(
    "SELECT question_id FROM question_solutions WHERE language = $1 AND question_id = ANY($2::text[])",
    [language, ids],
  );
  return new Set(rows.map((r) => r.question_id));
}
