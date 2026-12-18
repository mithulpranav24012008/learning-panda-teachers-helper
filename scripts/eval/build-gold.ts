/**
 * Turn the human-readable question set (eval/test-questions.md) into eval/gold.jsonl.
 * The Markdown file stays the source of truth: edit it, then run `npm run eval:gold`.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "eval", "test-questions.md");
const OUT = path.join(ROOT, "eval", "gold.jsonl");

export interface ExpectedChapter {
  book_code: string;
  chapter: number;
}

export interface GoldRow {
  id: string;
  family: string;
  lang: "en" | "hi" | "hinglish";
  query: string;
  /** For follow-up questions: the earlier turn, as written in brackets. */
  context: string | null;
  /** Any one of these chapters counts as a correct retrieval. */
  expected_chapters: ExpectedChapter[];
  expected_behaviour: string;
  check: string;
}

const LANGS: Record<string, GoldRow["lang"]> = { EN: "en", HI: "hi", HG: "hinglish" };

/** Parse "jhsc1:ch09 / jesc1:ch09", "jesc1:ch11 + ch12", "legy2:ch03–05", "—". */
export function parseChapters(cell: string): ExpectedChapter[] {
  const out: ExpectedChapter[] = [];
  let lastCode: string | null = null;
  for (const part of cell.split(/\s*(?:\/|\bor\b|\+|,)\s*/)) {
    const p = part.trim();
    let m = p.match(/^([a-z]{4,5}\d):ch(\d+)(?:[–-](\d+))?$/);
    let code: string | null = null;
    let start = 0;
    let end = 0;
    if (m) {
      code = m[1];
      start = Number(m[2]);
      end = m[3] ? Number(m[3]) : start;
    } else if ((m = p.match(/^ch(\d+)(?:[–-](\d+))?$/)) && lastCode) {
      code = lastCode;
      start = Number(m[1]);
      end = m[2] ? Number(m[2]) : start;
    }
    if (!code) continue;
    lastCode = code;
    for (let ch = start; ch <= end; ch++) out.push({ book_code: code, chapter: ch });
  }
  return out;
}

/** Split "[after: Electricity kit] Make it simpler." into context and query. */
export function splitContext(text: string): { context: string | null; query: string } {
  const m = text.match(/^\[([^\]]+)\]\s*(.*)$/);
  return m ? { context: m[1].trim(), query: m[2].trim() } : { context: null, query: text.trim() };
}

export function parseQuestionSet(md: string): GoldRow[] {
  const rows: GoldRow[] = [];
  let family = "";
  for (const line of md.split("\n")) {
    const h = line.match(/^## (F\d{2}) · (.+)$/);
    if (h) {
      family = h[2].replace(/\s*\(.*\)$/, "").trim();
      continue;
    }
    if (!/^\| F\d{2}-\d{2} \|/.test(line)) continue;
    const cells = line.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim().replace(/\\\|/g, "|"));
    const [id, lang, queryCell, chapters, behaviour, check] = cells;
    const { context, query } = splitContext(queryCell);
    rows.push({
      id,
      family,
      lang: LANGS[lang],
      query,
      context,
      expected_chapters: parseChapters(chapters),
      expected_behaviour: behaviour,
      check: check ?? "",
    });
  }
  return rows;
}

function main() {
  const rows = parseQuestionSet(fs.readFileSync(SRC, "utf8"));
  fs.writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const byLang = rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r.lang]: (a[r.lang] ?? 0) + 1 }), {});
  const families = new Set(rows.map((r) => r.family)).size;
  console.log(`Wrote ${rows.length} rows (${families} families) ${JSON.stringify(byLang)} → ${OUT}`);
}

if (require.main === module) main();
