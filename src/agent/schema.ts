import { z } from "zod";

/**
 * The teaching kit. Every factual field carries `source_ids`: the ids of the retrieved textbook
 * chunks it is based on, so the verifier can check each claim against its source.
 * Stories, analogies and mnemonics are "extra" (they may go beyond the book) and carry no sources.
 */

import { BLOOM_LEVELS, HOOK_KINDS, QUESTION_FORMATS, RESET_KINDS } from "../lib/pedagogy/levels";
export { BLOOM_LEVELS, QUESTION_FORMATS, type BloomLevel, type QuestionFormat } from "../lib/pedagogy/levels";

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
    .array(
      z.object({
        wrong: z.string(),
        correct: z.string(),
        source_ids: sourceIds,
        research_id: z.string().describe("The id from RESEARCH ON STUDENT MISCONCEPTIONS this is based on, e.g. \"elec-current-used-up\"; empty if none"),
      }),
    )
    .min(2)
    .describe("2-4 misconceptions students really have, with corrections; prefer the documented ones from the research list"),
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
      questions: z
        .array(
          z.object({
            marks: z.number(),
            question: z.string(),
            level: z.enum(BLOOM_LEVELS).describe("Bloom's level of thinking the question needs"),
            format: z.enum(QUESTION_FORMATS).describe("CBSE question format"),
          }),
        )
        .min(4),
      model_answer: z.object({ question: z.string(), points: z.array(z.string()) }),
    })
    .describe(
      "Practice questions: at least one each of 1, 2, 3 and 5 marks; at least three different Bloom levels including apply or higher; at least one competency-based question (case_based or assertion_reason); a model answer outline for one; never claim they are real past papers",
    ),
  lesson_plan: z
    .object({
      minutes: z.number(),
      objectives: z.array(z.string()).describe("Measurable: 'Students will be able to <action verb> ...'"),
      prior_knowledge: z.string().describe("What students already know (earlier class or chapter) and the opening question that connects to it"),
      phases: z.array(z.object({ minutes: z.number(), title: z.string(), teacher_does: z.string() })),
      exit_ticket: z.string().describe("One quick question every student answers at the end, to check the objectives were met"),
    })
    .describe("Timed lesson plan: hook to prior knowledge, explain with a worked example, guided then independent practice, check for understanding"),
  engagement: z
    .object({
      distraction_points: z
        .array(
          z.object({
            at_minute: z.number().describe("Roughly when it happens in a 40-minute period"),
            moment: z.string().describe("The exact part of THIS lesson where students tend to drift, e.g. 'when you write V = IR and start rearranging it'"),
            why: z.string().describe("Why minds wander at that moment (from the research given: passive listening, overload, no reason to care, too easy or too hard, an off-topic detail…)"),
            warning_signs: z.string().describe("What the teacher will see when it starts: blank looks, chatting, copying without thinking…"),
            prevent: z.string().describe("What to do just before that moment so it does not happen"),
            if_it_happens: z.string().describe("A quick way to win attention back if it happens anyway"),
            research_id: z.string().describe("A RESEARCH FINDINGS id only if that finding directly explains `why`; otherwise empty"),
          }),
        )
        .min(3)
        .describe("THE MAIN PART: 3-5 points in this lesson, in time order, where students generally get distracted, and how to stop it"),
      hook: z
        .object({
          kind: z.enum(HOOK_KINDS),
          text: z.string().describe("What the teacher says or shows in the first 2 minutes: a puzzle, prediction, surprising fact or everyday mystery students cannot yet explain"),
          payoff: z.string().describe("When and how the lesson answers the hook, so curiosity is rewarded"),
          source_ids: sourceIds,
        })
        .describe("The opening that makes students want the answer; any fact in it must be cited"),
      why_it_matters: z
        .array(z.string())
        .min(1)
        .describe("1-2 ways this topic matters in the students' own lives, plans or surroundings, in their words"),
      teacher_talk: z
        .array(Cited)
        .min(4)
        .describe("4-7 lines the teacher can say to explain the core idea: conversational, uses 'you', asks before telling, builds suspense, one idea per line; every fact cited"),
      attention_resets: z
        .array(z.object({ at_minute: z.number(), kind: z.enum(RESET_KINDS), prompt: z.string() }))
        .min(3)
        .describe("3-4 short moments, about every 8-10 minutes, where every student must think or answer, so minds do not wander"),
      cliffhanger: z.string().describe("A question to end on that the next lesson answers"),
      research_ids: z
        .array(z.string())
        .describe("Ids of the RESEARCH FINDINGS this section applies, e.g. [\"szpunar-quick-tests\"]; only ids given in the request"),
    })
    .describe("How to hook students on exactly what the teacher asked for, and keep their attention while teaching it"),
  summary: z.array(Cited).describe("Chapter summary, one point per item"),
  diagram: z
    .object({ name: z.string(), labels: z.array(z.string()), drawing_steps: z.array(z.string()), source_ids: sourceIds })
    .describe("How to draw and label the diagram for the board"),
  links: z.array(Cited).describe("How the chapters connect, one connection per item"),
} as const;

export type SectionName = keyof typeof KitSections;
export const SECTION_NAMES = Object.keys(KitSections) as SectionName[];

const KitBase = z.object({
  language: z.enum(["en", "hi", "ta"]),
  topic: z.string().describe("The topic, in the kit's language"),
  in_syllabus: z.boolean().describe("false if the SOURCES do not cover this topic"),
  grade_note: z.string().describe("If the teacher asked for a different class than the book's, say so here; else empty"),
  learning_outcomes: z
    .array(z.string())
    .describe("2-3 measurable outcomes for this kit: 'Students will be able to <action verb> ...' (define, explain, calculate, compare, predict, design)"),
});

/**
 * Full kit type: every section optional, since a focused request (e.g. a mnemonic) asks for a few.
 * learning_outcomes is optional here too: kits saved before it existed do not have it.
 */
export const KitSchema = KitBase.extend({ learning_outcomes: KitBase.shape.learning_outcomes.optional() }).extend(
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
  "engagement",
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
  if (kit.engagement) {
    if (kit.engagement.hook.source_ids.length) push("engagement", kit.engagement.hook.text, kit.engagement.hook.source_ids);
    kit.engagement.teacher_talk.forEach((l) => push("engagement", l.text, l.source_ids));
  }
  kit.summary?.forEach((s) => push("summary", s.text, s.source_ids));
  if (kit.diagram) push("diagram", `${kit.diagram.name}: ${kit.diagram.labels.join(", ")}`, kit.diagram.source_ids);
  kit.links?.forEach((s) => push("links", s.text, s.source_ids));
  return out;
}
