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
