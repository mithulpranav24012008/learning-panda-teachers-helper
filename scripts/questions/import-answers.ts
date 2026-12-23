/**
 * Load the written answers to the book questions into the app (question_solutions in data/app.db).
 * Answers are written by Claude (Anthropic), book by book, into data/answers/out/<book_code>.jsonl from the
 * task files in data/answers/tasks/ (one line per question: the question, its PDF page, the book's solution
 * for worked examples, and the book's printed answers where it has them). Each answer was checked against
 * the book's answer where there is one, or by working it out again.
 *
 * Line format: {"id","language","steps":[{"part","lines":[...]}],"final_answer","status","note"}
 *   status: "matches_book" | "verified" | "needs_review"
 *
 * Usage: npm run questions:import
 */
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { closeDb, db } from "../../src/lib/db";
import { pick } from "../../src/lib/ui-text";

const DIR = path.join(process.cwd(), "data", "answers", "out");
const EXCLUDE = path.join(process.cwd(), "data", "answers", "exclude.json");

const Answer = z.object({
  id: z.string().regex(/^[a-z]{4,5}\d-\d{2}-[xe]\d{3}$/),
  language: z.enum(["en", "hi", "ta"]),
  steps: z.array(z.object({ part: z.string().max(160), lines: z.array(z.string().min(1).max(1500)).min(1).max(60) })).min(1).max(80),
  final_answer: z.string().min(1).max(3000),
  status: z.enum(["matches_book", "verified", "needs_review"]),
  note: z.string().max(600).optional().default(""),
});

function defaultNote(status: string, kind: string, language: string): string {
  if (status === "matches_book")
    return kind === "example"
      ? pick(language, "Checked: matches the book's own solution.", "जाँचा गया: पुस्तक के अपने हल से मेल खाता है।")
      : pick(language, "Checked: matches NCERT's printed answer.", "जाँचा गया: NCERT के छपे उत्तर से मेल खाता है।");
  if (status === "verified") return pick(language, "Checked against the chapter text (the book prints no answer for this question).", "अध्याय के पाठ से जाँचा गया (पुस्तक में इस प्रश्न का उत्तर नहीं छपा है)।");
  return pick(language, "Check before use.", "उपयोग से पहले जाँचें।");
}

/** Answers, one JSON object each; an object that runs over several lines is joined. */
function records(text: string): unknown[] {
  const out: unknown[] = [];
  let buf = "";
  for (const line of text.split("\n")) {
    if (!line.trim() && !buf) continue;
    buf = buf ? `${buf}\n${line}` : line;
    try {
      out.push(JSON.parse(buf));
      buf = "";
    } catch {
      /* keep joining */
    }
  }
  if (buf.trim()) out.push(buf); // left over: reported as invalid
  return out;
}

/** Parts written inside a step's lines as [label, [lines]] become steps of their own. */
function normalise(raw: unknown): unknown {
  const r = raw as { steps?: { part?: string; lines?: unknown[] }[] };
  if (!r || typeof r !== "object" || !Array.isArray(r.steps)) return raw;
  const steps: { part: string; lines: string[] }[] = [];
  for (const s of r.steps) {
    const flat = (s.lines ?? []).filter((x): x is string => typeof x === "string");
    if (flat.length) steps.push({ part: s.part ?? "", lines: flat });
    for (const x of s.lines ?? [])
      if (Array.isArray(x) && x.length === 2 && Array.isArray(x[1])) steps.push({ part: String(x[0]), lines: x[1].map(String) });
  }
  return { ...r, steps };
}

async function main() {
  if (!fs.existsSync(DIR)) throw new Error(`No answers yet in ${DIR}`);
  const bad: string[] = [];
  // Entries left out of the question bank (not questions, or repeats): skip them and drop any old answers.
  const ex = fs.existsSync(EXCLUDE) ? (JSON.parse(fs.readFileSync(EXCLUDE, "utf8")) as { not_a_question?: string[]; duplicate?: string[] }) : {};
  const skip = new Set([...(ex.not_a_question ?? []), ...(ex.duplicate ?? [])]);
  const d = await db();
  const kinds = new Map((await d.query<{ id: string; kind: string }>("SELECT id, kind FROM questions")).map((r) => [r.id, r.kind]));
  const rows: { id: string; language: string; solution: string }[] = [];
  for (const f of fs.readdirSync(DIR).filter((n) => n.endsWith(".jsonl")).sort()) {
    for (const [i, raw] of records(fs.readFileSync(path.join(DIR, f), "utf8")).entries()) {
      let a: z.infer<typeof Answer>;
      try {
        a = Answer.parse(normalise(raw));
      } catch (e) {
        bad.push(`${f}:${i + 1} ${(e as Error).message.slice(0, 120).replace(/\s+/g, " ")}`);
        continue;
      }
      if (skip.has(a.id)) continue;
      const kind = kinds.get(a.id);
      if (!kind) {
        bad.push(`${f}:${i + 1} unknown id ${a.id}`);
        continue;
      }
      const solution = {
        question_id: a.id,
        language: a.language,
        steps: a.steps,
        final_answer: a.final_answer,
        status: a.status,
        check_note: a.note.trim() || defaultNote(a.status, kind, a.language),
        model: "Claude (Anthropic)",
      };
      rows.push({ id: a.id, language: a.language, solution: JSON.stringify(solution) });
    }
  }
  await d.transaction(async (tx) => {
    await tx.query("DELETE FROM question_solutions WHERE question_id = ANY($1::text[])", [[...skip]]);
    for (let i = 0; i < rows.length; i += 500) {
      const part = rows.slice(i, i + 500);
      await tx.query(
        `INSERT INTO question_solutions (question_id, language, solution)
         SELECT * FROM unnest($1::text[], $2::text[], $3::text[])
         ON CONFLICT (question_id, language) DO UPDATE SET solution = excluded.solution, created_at = public.utc_now_text()`,
        [part.map((r) => r.id), part.map((r) => r.language), part.map((r) => r.solution)],
      );
    }
  });
  console.log(`Imported ${rows.length} answers.${bad.length ? ` ${bad.length} lines skipped:\n  ${bad.slice(0, 20).join("\n  ")}` : ""}`);
  await closeDb();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
