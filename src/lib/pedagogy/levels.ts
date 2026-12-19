/** Bloom's taxonomy (revised, Anderson & Krathwohl 2001), lowest to highest. Kept free of zod so the browser can import it. */
export const BLOOM_LEVELS = ["remember", "understand", "apply", "analyse", "evaluate", "create"] as const;
export type BloomLevel = (typeof BLOOM_LEVELS)[number];

/** Question formats used in CBSE board papers. */
export const QUESTION_FORMATS = ["mcq", "assertion_reason", "short_answer", "long_answer", "case_based"] as const;
export type QuestionFormat = (typeof QUESTION_FORMATS)[number];
