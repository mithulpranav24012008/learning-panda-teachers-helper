/**
 * Retrieval eval: for every gold question that has expected chapters, does the right chapter
 * come back in the top results? Runs in two settings:
 *   open  — no filters (the teacher just types)
 *   class — filtered to the expected chapter's class (the teacher picked a class first)
 * Writes eval/results/retrieval-<mode>.md and a JSON file with each question's top hits.
 *
 * Usage: npm run eval:retrieval -- --mode=keyword|vector|hybrid
 */
import fs from "node:fs";
import path from "node:path";
import { search, type SearchMode } from "../../src/lib/search/hybrid";
import { saveQueryCache } from "../../src/lib/search/embed-query";
import { listBooks } from "../../src/lib/search/db";
import { hintsToFilters, parseHints } from "../../src/lib/search/hints";
import type { SearchHit } from "../../src/lib/search/types";
import type { GoldRow } from "./build-gold";

const ROOT = path.resolve(__dirname, "..", "..");
const GOLD = path.join(ROOT, "eval", "gold.jsonl");
const OUT_DIR = path.join(ROOT, "eval", "results");

const arg = (name: string, dflt: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? dflt;

/** Class a book code belongs to: NCERT codes start with j (Class 10) or l (Class 12). */
export const classOf = (bookCode: string) => (bookCode.startsWith("j") ? 10 : 12);

/** The query text the agent would search with; follow-ups carry the topic from the earlier turn. */
export function retrievalQuery(row: Pick<GoldRow, "query" | "context">): string {
  if (!row.context) return row.query;
  const topic = row.context.replace(/^(after|पिछला|previous)\s*:\s*/i, "").replace(/\b(kit|किट)\b/gi, "");
  return `${topic} ${row.query}`.trim();
}

/** 1-based rank of the first hit in an expected chapter (counting the other-language edition too), or 0. */
export function firstHitRank(hits: Pick<SearchHit, "book_code" | "pair_book_code" | "chapter">[], expected: Set<string>): number {
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (h.chapter == null) continue;
    if (expected.has(`${h.book_code}:${h.chapter}`)) return i + 1;
    if (h.pair_book_code && expected.has(`${h.pair_book_code}:${h.chapter}`)) return i + 1;
  }
  return 0;
}

interface Result {
  id: string;
  family: string;
  lang: string;
  setting: "open" | "class";
  rank: number;
  top: string[];
}

function table(results: Result[], key: "family" | "lang", setting: "open" | "class") {
  const groups = new Map<string, Result[]>();
  for (const r of results.filter((x) => x.setting === setting)) {
    const k = r[key];
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const line = (name: string, rs: Result[]) => {
    const r1 = rs.filter((r) => r.rank === 1).length / rs.length;
    const r5 = rs.filter((r) => r.rank >= 1 && r.rank <= 5).length / rs.length;
    const mrr = rs.reduce((s, r) => s + (r.rank ? 1 / r.rank : 0), 0) / rs.length;
    return `| ${name} | ${rs.length} | ${r1.toFixed(2)} | **${r5.toFixed(2)}** | ${mrr.toFixed(2)} |`;
  };
  const all = results.filter((x) => x.setting === setting);
  return [
    `| ${key === "family" ? "Question type" : "Language"} | Questions | Recall@1 | Recall@5 | MRR@10 |`,
    "|---|---|---|---|---|",
    ...[...groups.entries()].map(([k, rs]) => line(k, rs)),
    line("**All**", all),
  ].join("\n");
}

async function main() {
  const mode = arg("mode", "hybrid") as SearchMode;
  const rows: GoldRow[] = fs.readFileSync(GOLD, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  // Ambiguous questions should get a clarifying question, not a search, so they are scored by the agent eval.
  const scored = rows.filter((r) => r.expected_chapters.length > 0 && r.expected_behaviour !== "CLARIFY");
  const books = await listBooks();
  const results: Result[] = [];
  for (const row of scored) {
    const expected = new Set(row.expected_chapters.map((c) => `${c.book_code}:${c.chapter}`));
    const classes = [...new Set(row.expected_chapters.map((c) => classOf(c.book_code)))];
    const settings: ("open" | "class")[] =
      row.expected_behaviour === "GRADE" || classes.length > 1 ? ["open"] : ["open", "class"];
    for (const setting of settings) {
      const q = retrievalQuery(row);
      const filters = hintsToFilters(parseHints(q), setting === "class" ? { classes } : {}, books);
      const hits = await search(q, { mode, limit: 10, filters });
      results.push({
        id: row.id,
        family: row.family,
        lang: row.lang,
        setting,
        rank: firstHitRank(hits, expected),
        top: hits.slice(0, 5).map((h) => `${h.book_code}:${h.chapter ?? h.part}`),
      });
    }
  }
  if (mode !== "keyword") saveQueryCache();

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const misses = results.filter((r) => r.setting === "class" && (r.rank === 0 || r.rank > 5));
  const md = [
    `# Retrieval eval — ${mode}`,
    "",
    `Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC by \`npm run eval:retrieval -- --mode=${mode}\`.`,
    `${scored.length} of ${rows.length} gold questions are scored here: those with expected chapters, except ambiguous ones (refusals, scope, injection and clarify questions are scored by the agent eval).`,
    "Class, subject and chapter numbers mentioned in the question are applied as filters (as the agent will).",
    "A hit in either language edition of the expected chapter counts.",
    "",
    "## With the class filter (teacher picked a class)",
    "",
    table(results, "family", "class"),
    "",
    table(results, "lang", "class"),
    "",
    "## Open search (no filters)",
    "",
    table(results, "family", "open"),
    "",
    table(results, "lang", "open"),
    "",
    `## Misses with the class filter (${misses.length})`,
    "",
    "| ID | Lang | Top 5 |",
    "|---|---|---|",
    ...misses.map((m) => `| ${m.id} | ${m.lang} | ${m.top.join(", ")} |`),
    "",
  ].join("\n");
  fs.writeFileSync(path.join(OUT_DIR, `retrieval-${mode}.md`), md);
  fs.writeFileSync(path.join(OUT_DIR, `retrieval-${mode}.json`), JSON.stringify(results, null, 1));

  const pick = (s: "open" | "class") => {
    const rs = results.filter((r) => r.setting === s);
    return (rs.filter((r) => r.rank >= 1 && r.rank <= 5).length / rs.length).toFixed(3);
  };
  console.log(`${mode}: recall@5 class-filtered ${pick("class")}, open ${pick("open")} → eval/results/retrieval-${mode}.md`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
