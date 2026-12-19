import { embedLocalQuery, embedPassages } from "../search/local-embed";
import { REFERENCES } from "./references";
import { FINDINGS, findingText, type Finding, type FindingArea } from "./research-library";

/**
 * Picks the research findings that fit a teacher's request, using the same local multilingual
 * embedding model as the textbook search (so Hindi and Hinglish requests work too).
 * Every kit has a hook and attention resets, so the best curiosity and attention findings are always
 * included; the rest are the closest matches to the request.
 */

/** What the request is for, in words the findings use, so "Mnemonic for X" finds the memory research. */
const INTENT_WORDS: Record<string, string> = {
  explain: "explaining a new idea to the class",
  definition: "explaining a new term",
  compare: "explaining the difference between two ideas",
  process: "explaining the steps of a process",
  numerical: "worked example and problem solving practice",
  example: "worked examples",
  story: "story to make the class curious",
  mnemonic: "memory aid, remembering a list for longer",
  activity: "active learning activity in class",
  exam: "practice testing and exam preparation",
  lesson_plan: "planning a whole lesson, keeping attention",
  summary: "revising and remembering the chapter",
  diagram: "drawing a diagram while explaining",
  links: "connecting ideas across chapters",
};

let cache: Promise<Float32Array[]> | null = null;
function findingVectors() {
  cache ??= embedPassages(FINDINGS.map(findingText));
  return cache;
}

function dot(a: Float32Array, b: Float32Array) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/** Choose `n` findings: the best curiosity and attention ones, then the closest others (one finding per paper). */
export function pickFindings(scored: { f: Finding; score: number }[], n = 5): Finding[] {
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const out: Finding[] = [];
  const usedRefs = new Set<string>();
  const take = (pred: (f: Finding) => boolean) => {
    const hit = sorted.find(({ f }) => pred(f) && !out.includes(f) && !usedRefs.has(f.ref));
    if (hit) {
      out.push(hit.f);
      usedRefs.add(hit.f.ref);
    }
  };
  const always: FindingArea[] = ["curiosity", "attention"];
  for (const area of always) take((f) => f.area === area);
  while (out.length < n && out.length < FINDINGS.length) {
    const before = out.length;
    take(() => true);
    if (out.length === before) break;
  }
  return out;
}

export async function findingsFor(query: string, intent: string, n = 5): Promise<Finding[]> {
  try {
    const [vectors, q] = await Promise.all([findingVectors(), embedLocalQuery(`${INTENT_WORDS[intent] ?? ""}. ${query}`)]);
    return pickFindings(FINDINGS.map((f, i) => ({ f, score: dot(vectors[i], q) })), n);
  } catch {
    // The embedding model is unavailable: fall back to a fixed, broadly useful set.
    return pickFindings(FINDINGS.map((f, i) => ({ f, score: -i })), n);
  }
}

/** The block added to the agent's request. */
export function findingsBlock(list: Finding[]): string {
  if (!list.length) return "";
  return [
    "RESEARCH FINDINGS ON HOW STUDENTS LEARN (from published studies; use them to shape the hook, the lines to say, the attention resets and any lesson plan; put the ids you used in `research_ids`; they are NOT textbook sources and must not be cited as source_ids; do not claim a study was done with Indian school students unless it says so):",
    ...list.map((f) => `- [${f.id}] ${f.finding} In class: ${f.use} (${REFERENCES[f.ref].short}; studied: ${f.who})`),
  ].join("\n");
}
