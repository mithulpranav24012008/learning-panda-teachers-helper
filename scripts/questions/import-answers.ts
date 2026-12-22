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
import { getQuestion, saveSolution } from "../../src/lib/questions/store";
import { pick } from "../../src/lib/ui-text";

const DIR = path.join(process.cwd(), "data", "answers", "out");

const Answer = z.object({
  id: z.string().regex(/^[a-z]{4,5}\d-\d{2}-[xe]\d{3}$/),
  language: z.enum(["en", "hi", "ta"]),
  steps: z.array(z.object({ part: z.string().max(40), lines: z.array(z.string().min(1).max(1500)).min(1).max(40) })).min(1).max(30),
  final_answer: z.string().min(1).max(3000),
  status: z.enum(["matches_book", "verified", "needs_review"]),
  note: z.string().max(600).optional().default(""),
});

function defaultNote(status: string, kind: string, language: string): string {
  if (status === "matches_book")
    return kind === "example"
      ? pick(language, "Checked: matches the book's own solution.", "जाँचा गया: पुस्तक के अपने हल से मेल खाता है।")
      : pick(language, "Checked: matches NCERT's printed answer.", "जाँचा गया: NCERT के छपे उत्तर से मेल खाता है।");
  if (status === "verified") return pick(language, "Checked by working it out again (the book prints no answer for this question).", "दोबारा हल करके जाँचा गया (पुस्तक में इस प्रश्न का उत्तर नहीं छपा है)।");
  return pick(language, "Check before use.", "उपयोग से पहले जाँचें।");
}

function main() {
  if (!fs.existsSync(DIR)) throw new Error(`No answers yet in ${DIR}`);
  let ok = 0;
  const bad: string[] = [];
  for (const f of fs.readdirSync(DIR).filter((n) => n.endsWith(".jsonl")).sort()) {
    const lines = fs.readFileSync(path.join(DIR, f), "utf8").split("\n").filter((l) => l.trim());
    for (const [i, line] of lines.entries()) {
      let a: z.infer<typeof Answer>;
      try {
        a = Answer.parse(JSON.parse(line));
      } catch (e) {
        bad.push(`${f}:${i + 1} ${(e as Error).message.slice(0, 120).replace(/\s+/g, " ")}`);
        continue;
      }
      const q = getQuestion(a.id);
      if (!q) {
        bad.push(`${f}:${i + 1} unknown id ${a.id}`);
        continue;
      }
      saveSolution({
        question_id: a.id,
        language: a.language,
        steps: a.steps,
        final_answer: a.final_answer,
        status: a.status,
        check_note: a.note.trim() || defaultNote(a.status, q.kind, a.language),
        model: "Claude (Anthropic)",
      });
      ok++;
    }
  }
  console.log(`Imported ${ok} answers.${bad.length ? ` ${bad.length} lines skipped:\n  ${bad.slice(0, 20).join("\n  ")}` : ""}`);
}

main();
