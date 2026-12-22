import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { gemini, models, errorStatus } from "../gemini/client";
import { chapterPdfUrl } from "../syllabus/pdf";
import { pick } from "../ui-text";
import { dataDir } from "../app-db";
import { bookAnswers, getQuestion, saveSolution, savedSolution, type BookQuestion, type Solution } from "./store";

/**
 * Step-by-step solutions for book-back questions and worked examples, written from the chapter PDF itself
 * (the extracted text can lose formulas and figures), then checked:
 *   1. a second, different model solves it independently and compares;
 *   2. against the book's own answer where there is one (NCERT's printed answers section, or the worked
 *      solution of an example).
 * On disagreement the solution is rewritten once with the problem pointed out, then checked again. The
 * result is saved and shared, so each question is solved once per language.
 */

const Steps = z.object({
  found: z.boolean(),
  steps: z.array(z.object({ part: z.string(), lines: z.array(z.string()) })),
  final_answer: z.string(),
});
const Check = z.object({
  my_answer: z.string(),
  agrees: z.boolean(),
  book_answer_found: z.boolean(),
  matches_book: z.boolean(),
  problem: z.string(),
});

const prompts = new Map<string, string>();
const prompt = (name: string) => {
  if (!prompts.has(name)) prompts.set(name, fs.readFileSync(path.join(process.cwd(), "prompts", "system", `${name}.md`), "utf8"));
  return prompts.get(name)!;
};

const MAX_INLINE = 14 * 1024 * 1024; // base64 adds a third; requests must stay under ~20 MB

/** The chapter PDF: the data repo's copy, else a cached download from ncert.nic.in / cbseacademic.nic.in. */
export async function chapterPdf(q: Pick<BookQuestion, "book_code" | "chapter">): Promise<Buffer | null> {
  const repo = path.resolve(process.cwd(), process.env.DATA_REPO_PATH ?? "../ncert-cbse-10-12");
  const name = `${q.book_code}${String(q.chapter).padStart(2, "0")}.pdf`;
  const local = [path.join(repo, "raw", q.book_code, name), path.join(dataDir(), "extra-raw", `${q.book_code}.pdf`), path.join(dataDir(), "pdf-cache", name)];
  for (const f of local) if (fs.existsSync(f)) return fs.readFileSync(f);
  try {
    const r = await fetch(chapterPdfUrl(q.book_code, q.chapter).split("#")[0], { signal: AbortSignal.timeout(90_000), headers: { "user-agent": "Mozilla/5.0" } });
    const buf = Buffer.from(await r.arrayBuffer());
    if (!r.ok || buf.subarray(0, 4).toString() !== "%PDF" || buf.length > 40 * 1024 * 1024) return null;
    fs.mkdirSync(path.join(dataDir(), "pdf-cache"), { recursive: true });
    fs.writeFileSync(path.join(dataDir(), "pdf-cache", name), buf);
    return buf;
  } catch {
    return null;
  }
}

async function pdfPart(pdf: Buffer) {
  if (pdf.length <= MAX_INLINE) return { inlineData: { mimeType: "application/pdf", data: pdf.toString("base64") } };
  const tmp = path.join(dataDir(), "pdf-cache", `upload-${Date.now()}.pdf`);
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, pdf);
  try {
    const up = await gemini().files.upload({ file: tmp, config: { mimeType: "application/pdf" } });
    return { fileData: { mimeType: "application/pdf", fileUri: up.uri! } };
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

const where = (q: BookQuestion) =>
  `Book: NCERT "${q.book_title}" (Class ${q.class} ${q.subject}), chapter ${q.chapter}: ${q.chapter_title}.\n` +
  `Question: ${q.kind === "example" ? "worked example" : q.exercise}, number ${q.number}, on page ${q.page ?? "?"} of this PDF.\n` +
  `It begins (extracted text, symbols may be missing): "${q.text.slice(0, 160)}"`;

const LANG: Record<string, string> = { en: "en (English)", hi: "hi (Hindi, Devanagari)", ta: "ta (Tamil)" };

async function ask<T>(model: string, system: string, parts: object[], schema: z.ZodType<T>): Promise<T> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await gemini().models.generateContent({
        model,
        contents: [{ role: "user", parts: parts as never }],
        config: { systemInstruction: system, temperature: 0.2, responseMimeType: "application/json", responseJsonSchema: z.toJSONSchema(schema, { target: "draft-7" }) },
      });
      if (r.candidates?.[0]?.finishReason === "RECITATION") throw new Error("RECITATION");
      return schema.parse(JSON.parse(r.text ?? ""));
    } catch (err) {
      const s = errorStatus(err);
      if (attempt === 3 || (s && s !== 429 && s !== 500 && s !== 503 && s !== 504)) throw err;
      await new Promise((res) => setTimeout(res, 4000 * attempt));
    }
  }
  throw new Error("unreachable");
}

/** Run a call on one model, or on the other if the first is busy or out of quota. */
async function either<T>(first: string, second: string, run: (model: string) => Promise<T>): Promise<{ out: T; model: string }> {
  try {
    return { out: await run(first), model: first };
  } catch (err) {
    if ((err as Error).message === "RECITATION") throw err;
    return { out: await run(second), model: second };
  }
}

export class SolveError extends Error {}

type Solved = z.infer<typeof Steps>;
type Checked = z.infer<typeof Check>;

/** The book's answer to compare with: the example's own solution, or the book's printed answers section. */
function referenceFor(q: BookQuestion): string {
  if (q.kind === "example") return `The book's own worked solution (extracted text):\n${q.book_solution ?? ""}`;
  const answers = bookAnswers(q.book_code);
  return answers ? `NCERT's printed answers section for this book (extracted text; find this chapter and question if listed):\n${answers}` : "";
}

const solutionText = (s: Solved) => `${s.steps.map((p) => `${p.part ? `${p.part} ` : ""}${p.lines.join(" | ")}`).join("\n")}\nFINAL ANSWER: ${s.final_answer}`;
const bad = (c: Checked) => !c.agrees || (c.book_answer_found && !c.matches_book);

function save(q: BookQuestion, language: "en" | "hi" | "ta", solved: Solved, c: Checked, models_: string): Solution {
  const status = c.book_answer_found && c.matches_book && c.agrees ? "matches_book" : !bad(c) ? "verified" : "needs_review";
  const note =
    status === "matches_book"
      ? q.kind === "example"
        ? pick(language, "Checked by a second independent solution, and it matches the book's own solution.", "दूसरे स्वतंत्र हल से जाँचा गया, और यह पुस्तक के अपने हल से मेल खाता है।")
        : pick(language, "Checked by a second independent solution, and it matches NCERT's printed answer.", "दूसरे स्वतंत्र हल से जाँचा गया, और यह NCERT के छपे उत्तर से मेल खाता है।")
      : status === "verified"
        ? pick(language, "Checked by a second independent solution (the book prints no answer for this question).", "दूसरे स्वतंत्र हल से जाँचा गया (पुस्तक में इस प्रश्न का उत्तर नहीं छपा है)।")
        : `${pick(language, "Needs review", "जाँच ज़रूरी")}: ${c.problem || `${pick(language, "an independent solution got", "स्वतंत्र हल का उत्तर")} ${c.my_answer}`}`;
  saveSolution({ question_id: q.id, language, steps: solved.steps, final_answer: solved.final_answer, status, check_note: note, model: models_ });
  return savedSolution(q.id, language)!;
}

/** Solve one question (with the checker's feedback if given), check it, retry once if the check fails, save. */
async function solveOne(q: BookQuestion, language: "en" | "hi" | "ta", file: object, feedback?: string): Promise<Solution> {
  const reference = referenceFor(q);
  const solveParts = (fb?: string) => [file, { text: `${where(q)}\nOUTPUT LANGUAGE: ${LANG[language]}${fb ? `\n\nA checker found a problem with an earlier solution: ${fb}\nWrite a corrected solution.` : ""}` }];
  const checkParts = (sv: Solved) => [file, { text: `${where(q)}\n\nPROPOSED SOLUTION:\n${solutionText(sv)}\n\n${reference || "No book answer is available for this question."}` }];
  let solved = await either(models.generate, models.fallback, (m) => ask(m, prompt("solve"), solveParts(feedback), Steps));
  if (!solved.out.found) throw new SolveError("The question could not be found on its page in the PDF. Open the page to see it.");
  const checker = solved.model === models.generate ? models.fallback : models.generate;
  let check = await either(checker, solved.model, (m) => ask(m, prompt("check-solution"), checkParts(solved.out), Check));
  if (bad(check.out) && !feedback) {
    solved = await either(solved.model, checker, (m) => ask(m, prompt("solve"), solveParts(check.out.problem || `An independent solution got: ${check.out.my_answer}`), Steps));
    check = await either(checker, solved.model, (m) => ask(m, prompt("check-solution"), checkParts(solved.out), Check));
  }
  return save(q, language, solved.out, check.out, `${solved.model} (checked by ${check.model})`);
}

async function fileFor(q: BookQuestion) {
  const pdf = await chapterPdf(q);
  if (!pdf) throw new SolveError("The chapter's PDF could not be loaded from NCERT. Please try again later.");
  return pdfPart(pdf);
}

/** On demand (a question not solved in advance yet). */
export async function solveQuestion(id: string, language: "en" | "hi" | "ta"): Promise<Solution> {
  const cached = savedSolution(id, language);
  if (cached) return cached;
  const q = getQuestion(id);
  if (!q) throw new SolveError("This question is not in the library.");
  return solveOne(q, language, await fileFor(q));
}

const BatchSolved = z.object({ solutions: z.array(Steps.extend({ n: z.number().int() })) });
const BatchChecked = z.object({ checks: z.array(Check.extend({ n: z.number().int() })) });

/**
 * Solve in advance: up to 8 questions of one chapter in one request, checked together in one request; the
 * ones the check flags are solved again on their own with the problem pointed out. Returns counts.
 */
export async function solveBatch(qs: BookQuestion[], language: "en" | "hi" | "ta"): Promise<{ saved: number; flagged: number; failed: number }> {
  const todo = qs.filter((q) => !savedSolution(q.id, language));
  if (!todo.length) return { saved: 0, flagged: 0, failed: 0 };
  const file = await fileFor(todo[0]);
  const list = todo.map((q, i) => `Q${i + 1}. ${where(q)}`).join("\n\n");
  const solved = await either(models.generate, models.fallback, (m) =>
    ask(m, `${prompt("solve")}\n\nThere are several questions: solve each one separately and return them in "solutions", each with "n" = its Q number.`, [file, { text: `${list}\n\nOUTPUT LANGUAGE: ${LANG[language]}` }], BatchSolved),
  );
  const byN = new Map(solved.out.solutions.map((x) => [x.n, x]));
  const refs = [...new Set(todo.map((q) => referenceFor(q)).filter((r) => r.startsWith("NCERT")))].join("\n");
  const proposals = todo
    .map((q, i) => {
      const sv = byN.get(i + 1);
      const own = q.kind === "example" ? `\n${referenceFor(q)}` : "";
      return sv?.found ? `Q${i + 1}. ${where(q)}\nPROPOSED SOLUTION:\n${solutionText(sv)}${own}` : null;
    })
    .filter(Boolean)
    .join("\n\n---\n\n");
  const checker = solved.model === models.generate ? models.fallback : models.generate;
  const checks = proposals
    ? await either(checker, solved.model, (m) =>
        ask(m, `${prompt("check-solution")}\n\nThere are several questions: check each one separately and return them in "checks", each with "n" = its Q number.`, [file, { text: `${proposals}\n\n${refs || "No printed answers section for this book."}` }], BatchChecked),
      )
    : { out: { checks: [] }, model: checker };
  const checkByN = new Map(checks.out.checks.map((x) => [x.n, x]));
  let saved = 0;
  let flagged = 0;
  let failed = 0;
  for (const [i, q] of todo.entries()) {
    const sv = byN.get(i + 1);
    const c = checkByN.get(i + 1);
    try {
      if (sv?.found && c && !bad(c)) {
        save(q, language, sv, c, `${solved.model} (checked by ${checks.model}; batch)`);
      } else {
        flagged++;
        await solveOne(q, language, file, c?.problem || (c ? `An independent solution got: ${c.my_answer}` : undefined));
      }
      saved++;
    } catch {
      failed++;
    }
  }
  return { saved, flagged, failed };
}
