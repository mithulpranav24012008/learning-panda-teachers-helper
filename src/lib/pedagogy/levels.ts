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

/** Kinds of part in a class session (session planner). */
export const PHASES = ["hook", "recall", "explain", "demo", "activity", "discussion", "practice", "check", "bridge", "wrap_up"] as const;
export type Phase = (typeof PHASES)[number];

/** How students take part in a session part. */
export const INTERACTIONS = [...RESET_KINDS, "cold_call", "volunteer_demo", "group_task", "story_and_predict", "board_race", "individual_practice"] as const;
export type Interaction = (typeof INTERACTIONS)[number];

/**
 * What the teacher has in class for a session plan. Many classrooms have only a blackboard, so that is the
 * default, and every part that would use objects also says how to do it with the blackboard alone.
 */
export const RESOURCE_LEVELS = ["board", "everyday", "lab"] as const;
export type ResourceLevel = (typeof RESOURCE_LEVELS)[number];
