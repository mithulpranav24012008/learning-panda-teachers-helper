import crypto from "node:crypto";
import type { HomeworkResponse, TestResponse } from "../agent/assess";
import type { PlanResponse } from "../agent/planner";
import type { KitResponse } from "../agent/types";
import { appDb } from "./app-db";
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
export function saveKit(teacherId: string, query: string, res: KitResponse): string {
  const id = crypto.randomUUID();
  const langs = Object.keys(res.kits);
  const first = res.kits.en ?? res.kits.hi;
  const top = res.sources[0];
  appDb()
    .prepare(
      `INSERT INTO kits (id, teacher_id, query, language, topic, class, subject, chapter_title, response)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, teacherId, query, langs.length > 1 ? "both" : langs[0], first?.topic ?? query, top?.class ?? null, top?.subject ?? null, top?.chapter_title ?? null, JSON.stringify(res));
  return id;
}

/** Save a class session plan to a teacher's history (same list as kits). Returns its id. */
export function savePlan(teacherId: string, res: PlanResponse): string {
  const id = crypto.randomUUID();
  const top = res.sources[0];
  const query = `${res.meta.minutes} min: ${res.meta.topics.join(", ")}`;
  appDb()
    .prepare(
      `INSERT INTO kits (id, teacher_id, query, language, topic, class, subject, chapter_title, response)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, teacherId, query, res.plan.language, res.plan.title, top?.class ?? null, top?.subject ?? null, top?.chapter_title ?? null, JSON.stringify(res));
  return id;
}

/** Save a homework sheet or test paper to a teacher's history. Returns its id. */
export function saveAssessment(teacherId: string, res: HomeworkResponse | TestResponse): string {
  const id = crypto.randomUUID();
  const ch = res.meta.chapters;
  const title = res.kind === "homework" ? res.homework.title : res.test.title;
  const query = res.kind === "homework" ? `Homework · ${res.request.questions ?? ""} questions: ${ch.map((c) => c.title).join(", ")}` : `Test · ${res.test.sections.reduce((a, x) => a + x.questions.reduce((b, q) => b + q.marks, 0), 0)} marks: ${ch.map((c) => c.title).join(", ")}`;
  appDb()
    .prepare(
      `INSERT INTO kits (id, teacher_id, query, language, topic, class, subject, chapter_title, response)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, teacherId, query, res.request.language, title, ch[0]?.class ?? null, ch[0]?.subject ?? null, ch[0]?.title ?? null, JSON.stringify(res));
  return id;
}

/** A teacher's saved kits, newest first, optionally filtered by text in the question, topic or chapter. */
export function listKits(teacherId: string, search = "", limit = 100): HistoryItem[] {
  const like = `%${search.replace(/[%_]/g, (c) => `\\${c}`)}%`;
  return appDb()
    .prepare(
      `SELECT id, created_at, query, language, topic, class, subject, chapter_title FROM kits
       WHERE teacher_id = ? AND (? = '' OR query LIKE ? ESCAPE '\\' OR topic LIKE ? ESCAPE '\\' OR chapter_title LIKE ? ESCAPE '\\')
       ORDER BY created_at DESC, rowid DESC LIMIT ?`,
    )
    .all(teacherId, search, like, like, like, limit) as HistoryItem[];
}

/** One saved kit, only if it belongs to this teacher. */
export function getKit(teacherId: string, id: string): (HistoryItem & { response: KitResponse | PlanResponse | HomeworkResponse | TestResponse; rating: KitRating | null }) | null {
  const row = appDb().prepare("SELECT * FROM kits WHERE id = ? AND teacher_id = ?").get(id, teacherId) as
    | (HistoryItem & { response: string; rating: string | null })
    | undefined;
  return row ? { ...row, response: JSON.parse(row.response) as KitResponse | PlanResponse | HomeworkResponse | TestResponse, rating: row.rating ? (JSON.parse(row.rating) as KitRating) : null } : null;
}

/** Save the owner's checklist rating of a kit. */
export function rateKit(teacherId: string, id: string, rating: KitRating): boolean {
  return appDb().prepare("UPDATE kits SET rating = ? WHERE id = ? AND teacher_id = ?").run(JSON.stringify(rating), id, teacherId).changes > 0;
}

export function deleteKit(teacherId: string, id: string): boolean {
  return appDb().prepare("DELETE FROM kits WHERE id = ? AND teacher_id = ?").run(id, teacherId).changes > 0;
}
