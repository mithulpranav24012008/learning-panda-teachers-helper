import { z } from "zod";

const Filters = z
  .object({
    classes: z.array(z.union([z.literal(10), z.literal(12)])).max(2).optional(),
    subjects: z.array(z.string().max(60)).max(5).optional(),
    book_codes: z.array(z.string().regex(/^[a-z]{4,5}\d$/)).max(5).optional(),
    chapter: z.number().int().min(1).max(40).optional(),
  })
  .strict();

const Intent = z.enum(["explain", "definition", "compare", "process", "numerical", "example", "story", "mnemonic", "activity", "exam", "lesson_plan", "summary", "diagram", "links"]);

/** Body of POST /api/query. */
export const QueryRequest = z
  .object({
    query: z.string().trim().min(1, "Type a topic or question.").max(500, "Keep the question under 500 characters."),
    language: z.enum(["en", "hi", "ta", "both"]).optional(),
    filters: Filters.optional(),
    previous: z
      .object({
        query: z.string().max(500),
        topic: z.string().max(200),
        language: z.enum(["en", "hi", "ta"]),
        intent: Intent,
        chapters: z.array(z.object({ book_code: z.string().regex(/^[a-z]{4,5}\d$/), chapter: z.number().int() })).max(3),
      })
      .optional(),
  })
  .strict();

export type QueryRequest = z.infer<typeof QueryRequest>;

/** Body of POST /api/plan: the length of the class and today's topics. */
export const PlanRequestBody = z
  .object({
    topics: z
      .array(z.string().trim().min(2, "Each topic needs a name.").max(120, "Keep each topic under 120 characters."))
      .min(1, "Add at least one topic.")
      .max(5, "Plan at most 5 topics in one class."),
    minutes: z.number().int().min(10, "A class needs at least 10 minutes.").max(180, "Plan at most 180 minutes."),
    cls: z.union([z.literal(10), z.literal(12)]),
    subject: z.string().max(60).optional(),
    /** The teacher's subjects for this class (from Settings); topics are looked for only in these. */
    subjects: z.array(z.string().max(60)).max(20).optional(),
    language: z.enum(["en", "hi", "ta"]),
    resources: z.enum(["board", "everyday", "lab"]).default("board"),
    resources_note: z.string().trim().max(120, "Keep the list of things you have under 120 characters.").optional(),
    /** The chapters and topics the teacher ticked (kept with the plan, for its homework). */
    chapters: z.array(z.string().regex(/^[a-z]{4,5}\d:\d{1,2}$/)).max(5).optional(),
    topic_ids: z.record(z.string().regex(/^[a-z]{4,5}\d:\d{1,2}$/), z.array(z.string().regex(/^\d{1,2}(\.\d{1,2}){0,2}$/)).max(30)).optional(),
  })
  .strict();

const ChapterKey = z.string().regex(/^[a-z]{4,5}\d:\d{1,2}$/, "Pick chapters from the list.");

/** Optional topics per chosen chapter ({ "jesc1:11": ["11.4", "11.6.1"] }); a chapter left out means all of it. */
const TopicChoice = z
  .record(z.string().regex(/^[a-z]{4,5}\d:\d{1,2}$/), z.array(z.string().regex(/^\d{1,2}(\.\d{1,2}){0,2}$/)).max(30))
  .optional();

/** Body of POST /api/homework. */
export const HomeworkRequestBody = z
  .object({
    chapters: z.array(ChapterKey).min(1, "Pick at least one chapter.").max(4, "Pick at most 4 chapters for one homework."),
    questions: z.number().int().min(2, "Ask for at least 2 questions.").max(20, "Ask for at most 20 questions."),
    easy: z.number().int().min(0),
    challenging: z.number().int().min(0),
    include_review: z.boolean().default(true),
    topics: TopicChoice,
    language: z.enum(["en", "hi", "ta"]),
  })
  .strict()
  .refine((h) => h.easy + h.challenging <= h.questions, { message: "Easy and challenging questions cannot be more than the total." });

/** How many of a kind's questions to set on one topic or subtopic (no topic = anywhere in that chapter). */
const TopicAllocation = z
  .object({
    chapter: z.string().regex(/^[a-z]{4,5}\d:\d{1,2}$/),
    topic: z.string().regex(/^\d{1,2}(\.\d{1,2}){0,2}$/).optional(),
    count: z.number().int().min(1).max(30),
  })
  .strict();

/** One kind of question in a test: how many, marks each, how many easy and challenging (the rest medium), and optionally which topics they come from. */
export const TestSection = z
  .object({
    format: z.enum(["mcq", "assertion_reason", "short_answer", "long_answer", "case_based"]),
    count: z.number().int().min(1, "Each kind needs at least 1 question.").max(30),
    marks: z.number().int().min(1).max(10),
    easy: z.number().int().min(0),
    challenging: z.number().int().min(0),
    topics: z.array(TopicAllocation).max(12).optional(),
  })
  .strict()
  .refine((s) => s.easy + s.challenging <= s.count, { message: "Easy and challenging questions cannot be more than that kind's total." })
  .refine((s) => (s.topics ?? []).reduce((a, t) => a + t.count, 0) <= s.count, { message: "A kind's questions by topic cannot add up to more than that kind's total." });

/** Body of POST /api/test. */
export const TestRequestBody = z
  .object({
    chapters: z.array(ChapterKey).min(1, "Pick at least one chapter.").max(6, "Pick at most 6 chapters for one test."),
    sections: z
      .array(TestSection)
      .min(1, "Pick at least one kind of question.")
      .max(6)
      .refine((ss) => ss.reduce((a, x) => a + x.count * x.marks, 0) <= 100, { message: "Keep the paper at 100 marks or less." }),
    /** Optional: the paper's duration, printed in its header when given. */
    minutes: z.number().int().min(10).max(180).optional(),
    topics: TopicChoice,
    language: z.enum(["en", "hi", "ta"]),
  })
  .strict()
  .refine((t) => t.sections.every((s) => (s.topics ?? []).every((a) => t.chapters.includes(a.chapter))), { message: "Questions by topic must come from the chosen chapters." });
