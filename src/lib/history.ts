import crypto from "node:crypto";
import type { HomeworkResponse, TestResponse } from "../agent/assess";
import type { PlanResponse } from "../agent/planner";
import type { KitResponse } from "../agent/types";
import { changed, many, one } from "./db";
import type { KitRating } from "./pedagogy/rubric";

export interface HistoryItem {
  id: string;
  created_at: string;
  query: string;
  language: string;
  topic: string;
  class: number | null;
  subject: string | null;
  chapter_title: string | null;
}

/** Save a kit to a teacher's history. Returns its id. */
export async function saveKit(teacherId: string, query: string, res: KitResponse): Promise<string> {
  const id = crypto.randomUUID();
  const langs = Object.keys(res.kits);
  const first = res.kits.en ?? res.kits.hi;
  const top = res.sources[0];
  await many(
    `INSERT INTO kits (id, teacher_id, query, language, topic, class, subject, chapter_title, response)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, teacherId, query, langs.length > 1 ? "both" : langs[0], first?.topic ?? query, top?.class ?? null, top?.subject ?? null, top?.chapter_title ?? null, JSON.stringify(res)],
  );
  return id;
}

/** Save a class session plan to a teacher's history (same list as kits). Returns its id. */
export async function savePlan(teacherId: string, res: PlanResponse): Promise<string> {
  const id = crypto.randomUUID();
  const top = res.sources[0];
  const query = `${res.meta.minutes} min: ${res.meta.topics.join(", ")}`;
  await many(
    `INSERT INTO kits (id, teacher_id, query, language, topic, class, subject, chapter_title, response)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, teacherId, query, res.plan.language, res.plan.title, top?.class ?? null, top?.subject ?? null, top?.chapter_title ?? null, JSON.stringify(res)],
  );
  return id;
}

/** Save a homework sheet or test paper to a teacher's history. Returns its id. */
export async function saveAssessment(teacherId: string, res: HomeworkResponse | TestResponse): Promise<string> {
  const id = crypto.randomUUID();
  const ch = res.meta.chapters;
  const title = res.kind === "homework" ? res.homework.title : res.test.title;
  const query = res.kind === "homework" ? `Homework · ${res.request.questions ?? ""} questions: ${ch.map((c) => c.title).join(", ")}` : `Test · ${res.test.sections.reduce((a, x) => a + x.questions.reduce((b, q) => b + q.marks, 0), 0)} marks: ${ch.map((c) => c.title).join(", ")}`;
  await many(
    `INSERT INTO kits (id, teacher_id, query, language, topic, class, subject, chapter_title, response)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, teacherId, query, res.request.language, title, ch[0]?.class ?? null, ch[0]?.subject ?? null, ch[0]?.title ?? null, JSON.stringify(res)],
  );
  return id;
}

/** A teacher's saved kits, newest first, optionally filtered by text in the question, topic or chapter. */
export async function listKits(teacherId: string, search = "", limit = 100): Promise<HistoryItem[]> {
  const like = `%${search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  return many<HistoryItem>(
    `SELECT id, created_at, query, language, topic, class, subject, chapter_title FROM kits
     WHERE teacher_id = $1 AND ($2 = '' OR query ILIKE $3 OR topic ILIKE $3 OR chapter_title ILIKE $3)
     ORDER BY created_at DESC, seq DESC LIMIT $4`,
    [teacherId, search, like, limit],
  );
}

/** One saved kit, only if it belongs to this teacher. */
export async function getKit(
  teacherId: string,
  id: string,
): Promise<(HistoryItem & { response: KitResponse | PlanResponse | HomeworkResponse | TestResponse; rating: KitRating | null }) | null> {
  const row = await one<HistoryItem & { response: string; rating: string | null }>(
    "SELECT id, created_at, query, language, topic, class, subject, chapter_title, response, rating FROM kits WHERE id = $1 AND teacher_id = $2",
    [id, teacherId],
  );
  return row ? { ...row, response: JSON.parse(row.response) as KitResponse | PlanResponse | HomeworkResponse | TestResponse, rating: row.rating ? (JSON.parse(row.rating) as KitRating) : null } : null;
}

/** Save the owner's checklist rating of a kit. */
export async function rateKit(teacherId: string, id: string, rating: KitRating): Promise<boolean> {
  return (await changed("UPDATE kits SET rating = $1 WHERE id = $2 AND teacher_id = $3 RETURNING 1", [JSON.stringify(rating), id, teacherId])) > 0;
}

export async function deleteKit(teacherId: string, id: string): Promise<boolean> {
  return (await changed("DELETE FROM kits WHERE id = $1 AND teacher_id = $2 RETURNING 1", [id, teacherId])) > 0;
}
