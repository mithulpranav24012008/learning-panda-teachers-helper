import { z } from "zod";
import { BLOOM_LEVELS, QUESTION_FORMATS } from "../lib/pedagogy/levels";
import type { Claim } from "./schema";

/**
 * Homework sheets and test papers for the chapters a teacher picks.
 * Every answer states facts, so it cites the NCERT chunks it comes from and is checked like kit facts.
 */

const sourceIds = z.array(z.string()).describe('Ids of the SOURCE blocks the answer comes from, e.g. ["jesc1-ch11-004"]');
const Answer = z.object({ text: z.string().describe("The correct answer, complete enough to mark against"), source_ids: sourceIds });

export const HOMEWORK_TYPES = ["short_answer", "long_answer", "numerical", "mcq", "fill_blank", "real_life", "diagram", "activity"] as const;

export const HomeworkSchema = z.object({
  language: z.enum(["en", "hi", "ta"]),
  title: z.string(),
  in_syllabus: z.boolean(),
  instructions: z.string().describe("1-2 sentences for students: how to do it and how long it should take"),
  estimated_minutes: z.number().describe("How long an average student needs for the whole sheet"),
  questions: z
    .array(
      z.object({
        type: z.enum(HOMEWORK_TYPES),
        question: z.string(),
        options: z.array(z.string()).describe("4 options for mcq; empty otherwise"),
        level: z.enum(BLOOM_LEVELS),
        chapter: z.string().describe("Which chosen chapter it is from"),
        is_review: z.boolean().describe("true for a question that brings back an earlier idea (spaced practice)"),
        difficulty: z.enum(["easy", "medium", "challenging"]).describe("As set by the NUMBER OF QUESTIONS split"),
        answer: Answer,
      }),
    )
    .min(3),
  parent_note: z.string().describe("One sentence a parent can read: what this homework practises"),
});
export type Homework = z.infer<typeof HomeworkSchema>;

export const TestSchema = z.object({
  language: z.enum(["en", "hi", "ta"]),
  title: z.string(),
  in_syllabus: z.boolean(),
  general_instructions: z.array(z.string()).min(2),
  sections: z
    .array(
      z.object({
        name: z.string().describe("e.g. 'Section A'"),
        title: z.string().describe("e.g. 'Multiple choice questions'"),
        format: z.enum(QUESTION_FORMATS),
        questions: z
          .array(
            z.object({
              question: z.string().describe("For case_based: the short case, then the sub-questions"),
              options: z.array(z.string()).describe("4 options for mcq; the 4 standard choices for assertion_reason; empty otherwise"),
              marks: z.number(),
              difficulty: z.enum(["easy", "medium", "challenging"]).describe("As set for this section in the PAPER STRUCTURE"),
              level: z.enum(BLOOM_LEVELS),
              chapter: z.string(),
              topic: z.string().describe("The topic it is set on, copied from the PAPER STRUCTURE (e.g. '11.4 Ohm's Law'); empty if its section gave no topics"),
              answer: Answer,
              marking_points: z.array(z.string()).describe("Points to award marks for (one per mark for 2+ mark questions)"),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});
export type TestPaper = z.infer<typeof TestSchema>;

/** Answers are the factual claims to check. */
export function homeworkClaims(h: Homework): Claim[] {
  return h.questions.filter((q) => q.answer.text.trim()).map((q) => ({ section: "exam" as const, text: `${q.question} → ${q.answer.text}`, source_ids: q.answer.source_ids }));
}
export function testClaims(t: TestPaper): Claim[] {
  return t.sections.flatMap((s) => s.questions.filter((q) => q.answer.text.trim()).map((q) => ({ section: "exam" as const, text: `${q.question} → ${q.answer.text}`, source_ids: q.answer.source_ids })));
}

export function totalMarks(t: TestPaper): number {
  return t.sections.reduce((sum, s) => sum + s.questions.reduce((a, q) => a + q.marks, 0), 0);
}

/** Marks per chapter and per Bloom level: the paper's blueprint. */
export function blueprint(t: TestPaper) {
  const byChapter = new Map<string, number>();
  const byLevel = new Map<string, number>();
  const byDifficulty = new Map<string, number>();
  const byTopic = new Map<string, number>();
  for (const s of t.sections) {
    for (const q of s.questions) {
      if (q.topic?.trim()) byTopic.set(q.topic.trim(), (byTopic.get(q.topic.trim()) ?? 0) + q.marks);
      byChapter.set(q.chapter, (byChapter.get(q.chapter) ?? 0) + q.marks);
      byLevel.set(q.level, (byLevel.get(q.level) ?? 0) + q.marks);
      if (q.difficulty) byDifficulty.set(q.difficulty, (byDifficulty.get(q.difficulty) ?? 0) + q.marks);
    }
  }
  const order = ["easy", "medium", "challenging"];
  return { byChapter: [...byChapter], byLevel: [...byLevel], byDifficulty: [...byDifficulty].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])), byTopic: [...byTopic] };
}

export type PaperFormat = "mcq" | "assertion_reason" | "short_answer" | "long_answer" | "case_based";
export interface BlueprintRow {
  format: PaperFormat;
  count: number;
  marks: number;
}

/**
 * The paper's structure, worked out here so the marks always add up: roughly the CBSE mix (MCQ ~20%,
 * assertion–reason ~10%, short ~25%, long ~25%, case-based ~20%) among the formats the teacher allowed,
 * then topped up to the exact total with the smallest-mark format. Order follows CBSE sections.
 */
export function paperBlueprint(total: number, formats: PaperFormat[]): BlueprintRow[] {
  const order: PaperFormat[] = ["mcq", "assertion_reason", "short_answer", "long_answer", "case_based"];
  const allowed = order.filter((f) => formats.includes(f));
  if (!allowed.length) return [];
  const shortMarks = total <= 30 ? 2 : 3;
  const marksOf: Record<PaperFormat, number> = { mcq: 1, assertion_reason: 1, short_answer: shortMarks, long_answer: 5, case_based: 4 };
  const share: Record<PaperFormat, number> = { mcq: 0.2, assertion_reason: 0.1, short_answer: 0.25, long_answer: 0.25, case_based: 0.2 };
  const shareSum = allowed.reduce((a, f) => a + share[f], 0);
  const rows = allowed.map((f) => ({ format: f, marks: marksOf[f], count: Math.max(marksOf[f] <= total ? 1 : 0, Math.floor(((share[f] / shareSum) * total) / marksOf[f])) }));
  const sum = () => rows.reduce((a, r) => a + r.count * r.marks, 0);
  // Too many marks (tiny totals): drop the biggest questions first, keeping at least one of each if possible.
  for (const r of [...rows].sort((a, b) => b.marks - a.marks)) while (sum() > total && r.count > 0) r.count--;
  // Top up with the smallest-mark format until the total is exact.
  const smallest = [...rows].sort((a, b) => a.marks - b.marks)[0];
  while (total - sum() >= smallest.marks) smallest.count++;
  // Not exact (e.g. only 4- and 5-mark formats): search the combinations for the one closest to the mix.
  if (sum() !== total) {
    const best = exactCombination(rows.map((r) => r.marks), rows.map((r) => (share[r.format] / shareSum) * total / r.marks), total);
    if (best) best.forEach((c, i) => (rows[i].count = c));
  }
  // Still not exact and short answers are allowed: CBSE papers mix 2- and 3-mark short answers, so try both.
  if (sum() !== total && rows.some((r) => r.format === "short_answer")) {
    const alt = shortMarks === 2 ? 3 : 2;
    const withAlt = [...rows, { format: "short_answer" as PaperFormat, marks: alt, count: 0 }];
    const ideal = withAlt.map((r) => (r.format === "short_answer" ? (share.short_answer / shareSum) * total / (2 * r.marks) : (share[r.format] / shareSum) * total / r.marks));
    const best = exactCombination(withAlt.map((r) => r.marks), ideal, total, withAlt.map((r) => r.format === "short_answer" && r.marks === alt));
    if (best) {
      best.forEach((c, i) => (withAlt[i].count = c));
      rows.splice(0, rows.length, ...withAlt);
    }
  }
  return rows.filter((r) => r.count > 0).sort((a, b) => order.indexOf(a.format) - order.indexOf(b.format) || a.marks - b.marks);
}

/** Counts (one per mark value) that add up exactly to `total`, closest to `ideal` and using every format if possible. */
function exactCombination(marks: number[], ideal: number[], total: number, optional: boolean[] = []): number[] | null {
  let best: { counts: number[]; score: number } | null = null;
  const counts = new Array(marks.length).fill(0);
  const walk = (i: number, left: number) => {
    if (i === marks.length) {
      if (left !== 0) return;
      const missing = counts.filter((c, k) => c === 0 && !optional[k]).length;
      const score = missing * 1000 + counts.reduce((a, c, k) => a + (c - ideal[k]) ** 2, 0);
      if (!best || score < best.score) best = { counts: [...counts], score };
      return;
    }
    for (let c = 0; c * marks[i] <= left; c++) {
      counts[i] = c;
      walk(i + 1, left - c * marks[i]);
    }
    counts[i] = 0;
  };
  walk(0, total);
  return best ? (best as { counts: number[] }).counts : null;
}
