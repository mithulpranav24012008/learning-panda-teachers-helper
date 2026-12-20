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
    language: z.enum(["en", "hi", "both"]).optional(),
    filters: Filters.optional(),
    previous: z
      .object({
        query: z.string().max(500),
        topic: z.string().max(200),
        language: z.enum(["en", "hi"]),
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
    language: z.enum(["en", "hi"]),
    resources: z.enum(["board", "everyday", "lab"]).default("board"),
    resources_note: z.string().trim().max(120, "Keep the list of things you have under 120 characters.").optional(),
  })
  .strict();
