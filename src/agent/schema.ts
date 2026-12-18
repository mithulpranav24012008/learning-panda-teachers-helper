import { z } from "zod";

/**
 * The teaching kit. Every factual field carries `source_ids`: the ids of the retrieved textbook
 * chunks it is based on, so the verifier can check each claim against its source.
 * Stories, analogies and mnemonics are "extra" (they may go beyond the book) and carry no sources.
 */

const sourceIds = z.array(z.string()).describe("Ids of the SOURCE blocks this is based on, e.g. [\"jesc1-ch09-004\"]");
const Cited = z.object({ text: z.string(), source_ids: sourceIds });

export const KitSections = {
  simple_explanation: Cited.describe("4-6 sentences a student of this class can follow"),
  detailed_explanation: z.array(Cited).min(3).describe("Step-by-step explanation, 3-6 steps, one step per item"),
  examples: z
    .array(z.object({ title: z.string(), body: z.string(), why_it_fits: z.string(), source_ids: sourceIds }))
    .min(2)
    .describe("2-3 everyday examples"),
  numerical: z
    .object({
      given: z.array(z.string()),
      formula: z.string(),
      steps: z.array(z.string()),
      answer: z.string(),
      source_ids: sourceIds,
    })
    .describe("Worked solution for a numerical question"),
  stories: z
    .array(z.object({ title: z.string(), body: z.string(), why_it_fits: z.string() }))
    .min(2)
    .describe("2-3 short stories or analogies (extra: may go beyond the book, but no wrong facts)"),
  mnemonics: z
    .array(z.object({ phrase: z.string(), expands_to: z.array(z.string()), how_to_use: z.string() }))
    .min(2)
    .describe("2-3 memory aids (extra)"),
  terms: z
    .array(z.object({ term: z.string(), english_term: z.string(), definition: z.string(), source_ids: sourceIds }))
    .min(3)
    .describe("Key terms with one-line definitions in the textbook's wording; english_term is empty for English kits"),
  misconceptions: z
    .array(z.object({ wrong: z.string(), correct: z.string(), source_ids: sourceIds }))
    .min(2)
    .describe("2-4 common misconceptions with corrections"),
  activity: z
    .object({
      title: z.string(),
      minutes: z.number(),
      materials: z.array(z.string()),
      steps: z.array(z.string()),
      safety: z.string(),
      check_question: z.string(),
    })
    .describe("One 5-10 minute classroom activity"),
  exam: z
    .object({
      questions: z.array(z.object({ marks: z.number(), question: z.string() })).min(4),
      model_answer: z.object({ question: z.string(), points: z.array(z.string()) }),
    })
    .describe("Practice questions: at least one each of 1, 2, 3 and 5 marks, and a model answer outline for one; never claim they are real past papers"),
  lesson_plan: z
    .object({
      minutes: z.number(),
      objectives: z.array(z.string()),
      phases: z.array(z.object({ minutes: z.number(), title: z.string(), teacher_does: z.string() })),
    })
    .describe("Timed lesson plan"),
  summary: z.array(Cited).describe("Chapter summary, one point per item"),
  diagram: z
    .object({ name: z.string(), labels: z.array(z.string()), drawing_steps: z.array(z.string()), source_ids: sourceIds })
    .describe("How to draw and label the diagram for the board"),
  links: z.array(Cited).describe("How the chapters connect, one connection per item"),
} as const;

export type SectionName = keyof typeof KitSections;
export const SECTION_NAMES = Object.keys(KitSections) as SectionName[];

const KitBase = z.object({
  language: z.enum(["en", "hi"]),
  topic: z.string().describe("The topic, in the kit's language"),
  in_syllabus: z.boolean().describe("false if the SOURCES do not cover this topic"),
  grade_note: z.string().describe("If the teacher asked for a different class than the book's, say so here; else empty"),
});

/** Full kit type: every section optional, since a focused request (e.g. a mnemonic) asks for a few. */
export const KitSchema = KitBase.extend(
  Object.fromEntries(SECTION_NAMES.map((n) => [n, KitSections[n].optional()])) as {
    [K in SectionName]: z.ZodOptional<(typeof KitSections)[K]>;
  },
);
export type Kit = z.infer<typeof KitSchema>;

/** Schema for one request: the base fields plus exactly the sections asked for, all required. */
export function kitSchemaFor(sections: SectionName[]) {
  const picked = Object.fromEntries(sections.map((n) => [n, KitSections[n]]));
  return KitBase.extend(picked);
}

/** JSON Schema sent to Gemini as the response contract. */
export function kitJsonSchema(sections: SectionName[]) {
  return z.toJSONSchema(kitSchemaFor(sections), { target: "draft-7" });
}

/** Sections whose text makes factual claims that must be grounded in the sources. */
export const FACTUAL_SECTIONS: SectionName[] = [
  "simple_explanation",
  "detailed_explanation",
  "examples",
  "numerical",
  "terms",
  "misconceptions",
  "summary",
  "diagram",
  "links",
];

export interface Claim {
  section: SectionName;
  text: string;
  source_ids: string[];
}

/** Every cited claim in a kit, flattened for the verifier. */
export function claimsOf(kit: Kit): Claim[] {
  const out: Claim[] = [];
  const push = (section: SectionName, text: string, source_ids: string[]) => {
    if (text.trim()) out.push({ section, text, source_ids });
  };
  if (kit.simple_explanation) push("simple_explanation", kit.simple_explanation.text, kit.simple_explanation.source_ids);
  kit.detailed_explanation?.forEach((s) => push("detailed_explanation", s.text, s.source_ids));
  kit.examples?.forEach((e) => push("examples", `${e.title}: ${e.body}`, e.source_ids));
  if (kit.numerical) push("numerical", [kit.numerical.formula, ...kit.numerical.steps, kit.numerical.answer].join(" "), kit.numerical.source_ids);
  kit.terms?.forEach((t) => push("terms", `${t.term}: ${t.definition}`, t.source_ids));
  kit.misconceptions?.forEach((m) => push("misconceptions", m.correct, m.source_ids));
  kit.summary?.forEach((s) => push("summary", s.text, s.source_ids));
  if (kit.diagram) push("diagram", `${kit.diagram.name}: ${kit.diagram.labels.join(", ")}`, kit.diagram.source_ids);
  kit.links?.forEach((s) => push("links", s.text, s.source_ids));
  return out;
}
