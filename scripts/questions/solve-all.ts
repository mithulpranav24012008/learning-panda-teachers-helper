/**
 * Solve every book-back question and worked example in advance, so answers are ready when a teacher opens
 * them. Chapter by chapter, 8 questions per request, each batch checked by a second model (see
 * src/lib/questions/solve.ts). Answers are written in the book's language (Hindi-medium and Sanskrit books
 * in Hindi, the rest in English). Resumable: solved questions are skipped, so run it again after a stop.
 *
 * Usage: npm run questions:solve [-- --book=jesc1] [--concurrency=2]
 */
import { searchDb } from "../../src/lib/search/db";
import { solveBatch } from "../../src/lib/questions/solve";
import { solvedIds, type BookQuestion } from "../../src/lib/questions/store";
import { errorStatus, quotaName } from "../../src/lib/gemini/client";

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const BATCH = 8;

async function main() {
  const only = arg("book");
  const concurrency = Number(arg("concurrency") ?? 2);
  const all = searchDb()
    .prepare(`SELECT * FROM questions ${only ? "WHERE book_code = ?" : ""} ORDER BY class, subject, book_code, chapter, kind DESC, rowid`)
    .all(...(only ? [only] : [])) as BookQuestion[];
  const langOf = (q: BookQuestion) => (q.medium === "hi" || q.medium === "sa" ? "hi" : "en") as "en" | "hi";
  // Group into batches of up to 8 from the same chapter (and language), skipping solved ones.
  const batches: BookQuestion[][] = [];
  const byChapter = new Map<string, BookQuestion[]>();
  for (const q of all) byChapter.set(`${q.book_code}:${q.chapter}`, [...(byChapter.get(`${q.book_code}:${q.chapter}`) ?? []), q]);
  let done = 0;
  for (const qs of byChapter.values()) {
    const solved = solvedIds(qs.map((q) => q.id), langOf(qs[0]));
    done += solved.size;
    const left = qs.filter((q) => !solved.has(q.id));
    for (let i = 0; i < left.length; i += BATCH) batches.push(left.slice(i, i + BATCH));
  }
  console.log(`${all.length} questions, ${done} already solved, ${all.length - done} to go in ${batches.length} batches.`);

  let stop = false;
  let totals = { saved: 0, flagged: 0, failed: 0 };
  const t0 = Date.now();
  const worker = async () => {
    while (!stop) {
      const b = batches.shift();
      if (!b) return;
      try {
        const r = await solveBatch(b, langOf(b[0]));
        totals = { saved: totals.saved + r.saved, flagged: totals.flagged + r.flagged, failed: totals.failed + r.failed };
        console.log(`${b[0].book_code} ch${b[0].chapter}: ${r.saved}/${b.length} saved (${r.flagged} re-solved, ${r.failed} failed) · total ${done + totals.saved}/${all.length} · ${Math.round((Date.now() - t0) / 60000)} min`);
      } catch (err) {
        if (errorStatus(err) === 429 && /PerDay/i.test(quotaName(err) ?? "")) {
          stop = true;
          console.log("Daily Gemini quota used up. Run `npm run questions:solve` again after it resets (about 13:30 IST); solved questions are kept.");
          return;
        }
        console.log(`${b[0].book_code} ch${b[0].chapter}: batch failed (${(err as Error).message.slice(0, 120)}); will retry next run`);
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  console.log(`Done this run: ${totals.saved} saved, ${totals.flagged} re-solved after a check, ${totals.failed} failed. ${done + totals.saved}/${all.length} solved in all.`);
}

main();
