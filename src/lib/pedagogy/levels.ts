/** Bloom's taxonomy (revised, Anderson & Krathwohl 2001), lowest to highest. Kept free of zod so the browser can import it. */
export const BLOOM_LEVELS = ["remember", "understand", "apply", "analyse", "evaluate", "create"] as const;
export type BloomLevel = (typeof BLOOM_LEVELS)[number];

/** Question formats used in CBSE board papers. */
export const QUESTION_FORMATS = ["mcq", "assertion_reason", "short_answer", "long_answer", "case_based"] as const;
export type QuestionFormat = (typeof QUESTION_FORMATS)[number];

/** Ways to open a lesson that create curiosity (an information gap students want to close). */
export const HOOK_KINDS = ["puzzle", "prediction", "surprising_fact", "everyday_mystery", "demo", "story"] as const;
export type HookKind = (typeof HOOK_KINDS)[number];

/** Short moments where every student has to think or respond. */
export const RESET_KINDS = ["think_pair_share", "predict_then_check", "quick_poll", "show_me_board", "turn_and_explain", "spot_the_mistake"] as const;
export type ResetKind = (typeof RESET_KINDS)[number];
