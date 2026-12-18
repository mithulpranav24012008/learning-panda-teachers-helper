/**
 * Ask the agent one question from the command line.
 *
 *   npm run ask -- "Explain refraction of light" --class=10 --lang=en
 *   npm run ask -- "प्रकाश का अपवर्तन समझाइए" --lang=hi
 *
 * Prints a short summary and writes the full response to eval/runs/ask-last.json.
 */
import fs from "node:fs";
import path from "node:path";
import { runAgent } from "../../src/agent";
import type { AgentRequest, OutputLanguage } from "../../src/agent/types";

const args = process.argv.slice(2);
const flag = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const query = args.filter((a) => !a.startsWith("--")).join(" ");

async function main() {
  if (!query) throw new Error('Usage: npm run ask -- "your question" [--class=10] [--subject=Science] [--lang=en|hi|both]');
  const req: AgentRequest = {
    query,
    language: flag("lang") as OutputLanguage | undefined,
    filters: {
      ...(flag("class") ? { classes: [Number(flag("class"))] } : {}),
      ...(flag("subject") ? { subjects: [flag("subject")!] } : {}),
    },
  };
  const res = await runAgent(req);
  const out = path.join(process.cwd(), "eval", "runs");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "ask-last.json"), JSON.stringify(res, null, 2));

  if (res.kind !== "kit") {
    console.log(`[${res.kind}] ${res.message}`);
    if (res.kind === "clarify") res.options.forEach((o) => console.log(`  - ${o.label}`));
    if (res.kind === "refusal" && res.suggestion) console.log(`  suggestion: ${res.suggestion}`);
    return;
  }
  for (const [lang, kit] of Object.entries(res.kits)) {
    if (!kit) continue;
    const sections = Object.keys(kit).filter((k) => !["language", "topic", "in_syllabus", "grade_note"].includes(k));
    console.log(`\n[${lang}] ${kit.topic} — sections: ${sections.join(", ")}`);
    console.log(`  ${kit.simple_explanation?.text.slice(0, 300)}`);
    if (kit.mnemonics?.[0]) console.log(`  mnemonic: ${kit.mnemonics[0].phrase} → ${kit.mnemonics[0].expands_to.join(", ")}`);
    if (kit.grade_note) console.log(`  grade note: ${kit.grade_note}`);
  }
  console.log(`\nsources: ${res.sources.map((s) => `${s.book_code}:${s.chapter} p${s.pages}`).join(", ")}`);
  console.log(`model: ${res.meta.model}, ${res.meta.ms} ms, retrieval: ${res.meta.retrieval}, regenerated: ${res.meta.regenerated}`);
  for (const w of res.warnings) console.log(`warning [${w.code}]: ${w.message}${w.details ? `\n    ${w.details.slice(0, 4).join("\n    ")}` : ""}`);
  console.log("\nFull response → eval/runs/ask-last.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
