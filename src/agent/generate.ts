import fs from "node:fs";
import path from "node:path";
import { ThinkingLevel } from "@google/genai";
import { errorStatus, gemini, models, withRetry } from "../lib/gemini/client";
import type { SearchHit } from "../lib/search/types";
import { kitJsonSchema, kitSchemaFor, type Kit, type SectionName } from "./schema";
import { sourceBlocks } from "./retrieve";
import { outputLanguageLine } from "../lib/lang";
import { misconceptionsFor, researchBlock } from "../lib/pedagogy/misconceptions";
import type { Finding } from "../lib/pedagogy/research-library";
import { findingsBlock, findingsFor } from "../lib/pedagogy/research-search";
import type { FollowUp, Intent } from "./types";

/** Which kit sections each kind of request gets. A plain topic gets the full kit. */
/**
 * Sections for each kind of request. Every kit also gets the "Hook the class" section (engagement),
 * written for the teacher's exact request: see withHook.
 */
const BASE_SECTIONS: Record<Intent, SectionName[]> = {
  explain: ["simple_explanation", "detailed_explanation", "examples", "stories", "mnemonics", "terms", "misconceptions", "activity", "exam"],
  definition: ["simple_explanation", "terms", "examples", "misconceptions"],
  compare: ["simple_explanation", "detailed_explanation", "terms", "misconceptions"],
  process: ["simple_explanation", "detailed_explanation", "mnemonics"],
  numerical: ["simple_explanation", "numerical", "misconceptions"],
  example: ["simple_explanation", "examples"],
  story: ["simple_explanation", "stories"],
  mnemonic: ["simple_explanation", "mnemonics", "terms"],
  activity: ["simple_explanation", "activity"],
  exam: ["simple_explanation", "exam"],
  lesson_plan: ["simple_explanation", "lesson_plan", "activity"],
  summary: ["simple_explanation", "summary", "terms"],
  diagram: ["simple_explanation", "diagram"],
  links: ["simple_explanation", "links"],
};

/** Put the hook right after the simple explanation (or first), so it is part of every kit. */
function withHook(sections: SectionName[]): SectionName[] {
  if (sections.includes("engagement")) return sections;
  const at = sections.indexOf("simple_explanation") + 1;
  return [...sections.slice(0, at), "engagement", ...sections.slice(at)];
}

export const SECTIONS_BY_INTENT = Object.fromEntries(
  Object.entries(BASE_SECTIONS).map(([intent, sections]) => [intent, withHook(sections)]),
) as Record<Intent, SectionName[]>;

const FOLLOWUP_INSTRUCTIONS: Record<Exclude<FollowUp, null>, string> = {
  simpler: "Rewrite the material at a simpler level for students who are finding it hard: shorter sentences, more everyday words, one idea at a time.",
  another: "Give new, different items from the earlier kit (different examples, stories or mnemonics); do not repeat earlier ones.",
  language: "Give the same material in the requested language.",
  shorter: "Make it much shorter: keep only the most important points, as brief bullet-style items.",
  add: "Add what the teacher asks for to the earlier material.",
};

let systemPrompt: string | null = null;
function kitSystemPrompt(): string {
  systemPrompt ??= fs.readFileSync(path.join(process.cwd(), "prompts", "system", "kit.md"), "utf8");
  return systemPrompt;
}

const exampleBlocks = new Map<string, Record<string, string>>();

/** Style examples (prompts/examples/<lang>.md) for the requested sections, split by "## <section>" headings. */
export function examplesFor(lang: "en" | "hi" | "ta", sections: SectionName[]): string {
  // Tamil follows the English examples for style.
  const language = lang === "ta" ? "en" : lang;
  if (!exampleBlocks.has(language)) {
    const file = path.join(process.cwd(), "prompts", "examples", `${language}.md`);
    const blocks: Record<string, string> = {};
    if (fs.existsSync(file)) {
      const parts = fs.readFileSync(file, "utf8").split(/^## (\w+)\s*$/m);
      for (let i = 1; i < parts.length; i += 2) blocks[parts[i]] = parts[i + 1].trim();
    }
    exampleBlocks.set(language, blocks);
  }
  const blocks = exampleBlocks.get(language)!;
  const picked = sections.filter((s) => blocks[s]).map((s) => `### ${s}\n${blocks[s]}`);
  if (!picked.length) return "";
  return [
    "## Style examples",
    "Written by the team about OTHER topics. Match their quality, level and format. Never copy their facts into this kit.",
    ...picked,
  ].join("\n\n");
}

export interface GenerateInput {
  query: string;
  intent: Intent;
  language: "en" | "hi" | "ta";
  classLevel: number | null;
  /** The teacher wants material for a class other than the book's. */
  requestedClass: number | null;
  followUp: FollowUp;
  previousTopic?: string;
  sources: SearchHit[];
  /** Feedback from a failed verification, for the one retry. */
  feedback?: string[];
  /** Research findings picked for this request (research-search.ts). */
  findings?: Finding[];
}

/** Sections that use the research on student misconceptions. */
const PEDAGOGY_SECTIONS = new Set<SectionName>(["misconceptions", "lesson_plan", "activity", "engagement"]);

/**
 * Keep research ids only if they name entries we gave the model for this request: a misconception's
 * research_id (for these sources) and the hook's research_ids (the findings picked for this request).
 */
export function checkResearchIds(kit: Kit, sources: SearchHit[], findings: Finding[] = []): Kit {
  let out = kit;
  if (out.misconceptions) {
    const allowed = new Set(misconceptionsFor(sources).map((m) => m.id));
    out = { ...out, misconceptions: out.misconceptions.map((m) => ({ ...m, research_id: allowed.has(m.research_id) ? m.research_id : "" })) };
  }
  if (out.engagement) {
    const given = new Set(findings.map((f) => f.id));
    out = {
      ...out,
      engagement: {
        ...out.engagement,
        research_ids: [...new Set(out.engagement.research_ids ?? [])].filter((id) => given.has(id)),
        distraction_points: (out.engagement.distraction_points ?? [])
          .map((d) => ({ ...d, research_id: given.has(d.research_id) ? d.research_id : "" }))
          .sort((a, z) => a.at_minute - z.at_minute),
      },
    };
  }
  return out;
}

export function buildUserMessage(input: GenerateInput, sections: SectionName[]): string {
  const lines = [`TEACHER REQUEST: ${input.query}`, `OUTPUT LANGUAGE: ${outputLanguageLine(input.language)}`];
  if (input.classLevel) lines.push(`CLASS LEVEL OF THE BOOK: Class ${input.classLevel}`);
  if (input.requestedClass && input.requestedClass !== input.classLevel) {
    lines.push(
      `THE TEACHER WANTS THIS FOR CLASS ${input.requestedClass}. The book material is Class ${input.classLevel ?? "10/12"}. ` +
        `Write a grade_note saying so, and pitch the explanation for Class ${input.requestedClass} while keeping every fact correct.`,
    );
  }
  if (input.followUp) {
    lines.push(`FOLLOW-UP to an earlier kit${input.previousTopic ? ` on "${input.previousTopic}"` : ""}: ${FOLLOWUP_INSTRUCTIONS[input.followUp]}`);
  }
  if (input.intent === "numerical") {
    lines.push("NUMERICAL: solve with the numbers given in the TEACHER REQUEST above. Use worked examples in the SOURCES only for the method.");
  }
  lines.push(`SECTIONS TO FILL: ${sections.join(", ")}`);
  if (sections.includes("engagement")) {
    lines.push(
      `HOOK THE CLASS: write the engagement section for exactly this request ("${input.query}"), not for the chapter in general. ` +
        "The hook, the lines to say and the attention resets must lead into the specific idea, question, numerical or activity asked for.",
    );
  }
  if (sections.some((s) => PEDAGOGY_SECTIONS.has(s))) {
    const research = researchBlock(misconceptionsFor(input.sources));
    if (research) lines.push(research);
  }
  if (sections.includes("engagement") && input.findings?.length) lines.push(findingsBlock(input.findings));
  if (input.feedback?.length) {
    lines.push(
      "A CHECK OF YOUR LAST ANSWER FOUND THESE PROBLEMS. Fix them: remove or correct anything not supported by the SOURCES, and cite correct source ids.",
      ...input.feedback.map((f) => `- ${f}`),
    );
  }
  lines.push("", "SOURCES:", sourceBlocks(input.sources));
  return lines.join("\n");
}

export interface Generated {
  kit: Kit;
  model: string;
  fellBack: boolean;
}

const PRIMARY_TIMEOUT_MS = Number(process.env.GEN_TIMEOUT_MS ?? 30_000);
const FALLBACK_TIMEOUT_MS = 60_000;

async function callModel(model: string, userMessage: string, sections: SectionName[], language: "en" | "hi" | "ta", timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await withRetry(
      () =>
        gemini().models.generateContent({
          model,
          contents: userMessage,
          config: {
            systemInstruction: [kitSystemPrompt(), examplesFor(language, sections)].filter(Boolean).join("\n\n"),
            responseMimeType: "application/json",
            responseJsonSchema: kitJsonSchema(sections),
            temperature: 0.4,
            abortSignal: controller.signal,
            ...(model.includes("lite") ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          },
        }),
      { retries: 1, baseDelayMs: 1500 },
    );
    return res.text ?? "";
  } finally {
    clearTimeout(timer);
  }
}

function parseKit(text: string, sections: SectionName[], language: "en" | "hi" | "ta"): Kit {
  const json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  json.language = language; // the request decides the language, not the model
  return kitSchemaFor(sections).parse(json) as unknown as Kit;
}

/** Generate one kit: the main model first, then the fast model if it is slow, overloaded or returns bad JSON. */
export async function generateKit(input: GenerateInput): Promise<Generated> {
  const sections = SECTIONS_BY_INTENT[input.intent];
  if (sections.includes("engagement") && !input.findings) input = { ...input, findings: await findingsFor(input.query, input.intent) };
  const message = buildUserMessage(input, sections);
  try {
    const text = await callModel(models.generate, message, sections, input.language, PRIMARY_TIMEOUT_MS);
    return { kit: checkResearchIds(parseKit(text, sections, input.language), input.sources, input.findings), model: models.generate, fellBack: false };
  } catch (err) {
    const status = errorStatus(err);
    const reason = (err as Error)?.name === "AbortError" ? "timeout" : status ? `HTTP ${status}` : (err as Error)?.message?.slice(0, 80);
    const fallback = models.fallback !== models.generate ? models.fallback : models.fast;
    console.warn(`[generate] ${models.generate} failed (${reason}); falling back to ${fallback}`);
    const text = await callModel(fallback, message, sections, input.language, FALLBACK_TIMEOUT_MS);
    return { kit: checkResearchIds(parseKit(text, sections, input.language), input.sources, input.findings), model: fallback, fellBack: true };
  }
}
