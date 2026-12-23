/**
 * Teaching-quality report from teachers' checklist ratings (the "Rate this kit" form).
 * Reads data/app.db and writes eval/results/ratings.md: the share of "yes" for each checklist item,
 * overall and by subject and language. Comments are not copied into the report (they may name people).
 *
 *   npm run eval:ratings
 */
import fs from "node:fs";
import path from "node:path";
import { closeDb, many } from "../../src/lib/db";
import { RUBRIC, type KitRating, type RubricKey } from "../../src/lib/pedagogy/rubric";

interface Row {
  subject: string | null;
  language: string;
  rating: string;
}

export function summarise(ratings: KitRating[]) {
  return RUBRIC.map((item) => {
    const answered = ratings.map((r) => r.answers[item.key as RubricKey]).filter((v): v is boolean => v !== undefined);
    return { key: item.key, label: item.en, n: answered.length, yes: answered.filter(Boolean).length };
  });
}

function table(title: string, ratings: KitRating[]) {
  const lines = [`### ${title} (${ratings.length} kits)`, "", "| Checklist item | Yes | Answered | Share yes |", "|---|---|---|---|"];
  for (const r of summarise(ratings)) lines.push(`| ${r.label} | ${r.yes} | ${r.n} | ${r.n ? (r.yes / r.n).toFixed(2) : "—"} |`);
  return lines.join("\n");
}

async function main() {
  const rows = await many<Row>("SELECT subject, language, rating FROM kits WHERE rating IS NOT NULL");
  const all = rows.map((r) => ({ ...r, parsed: JSON.parse(r.rating) as KitRating }));
  const out = [
    "# Teacher ratings",
    "",
    `Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC by \`npm run eval:ratings\` from the "Rate this kit" checklist.`,
    "Each item is a yes/no answer from the teacher who made the kit. Items a teacher skipped are not counted.",
    "",
    all.length ? table("All rated kits", all.map((r) => r.parsed)) : "_No kits have been rated yet._",
  ];
  for (const key of ["subject", "language"] as const) {
    const groups = new Map<string, KitRating[]>();
    for (const r of all) groups.set(r[key] ?? "unknown", [...(groups.get(r[key] ?? "unknown") ?? []), r.parsed]);
    if (groups.size > 1) for (const [g, list] of [...groups].sort()) out.push("", table(`${key === "subject" ? "Subject" : "Language"}: ${g}`, list));
  }
  const file = path.join(process.cwd(), "eval", "results", "ratings.md");
  fs.writeFileSync(file, out.join("\n") + "\n");
  console.log(`${all.length} rated kits → ${path.relative(process.cwd(), file)}`);
}

if (process.argv[1]?.endsWith("ratings.ts")) main().then(() => closeDb());
