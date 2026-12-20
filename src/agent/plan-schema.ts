import { z } from "zod";
import { PHASES, INTERACTIONS } from "../lib/pedagogy/levels";
import type { Claim } from "./schema";

/**
 * A full class session: the teacher gives the length of the period and the topics for the day, and gets a
 * minute-by-minute plan built to keep every student listening, interested and taking part.
 * Facts the teacher will say carry `source_ids` (NCERT chunks) and are checked like kit facts.
 */

const sourceIds = z.array(z.string()).describe('Ids of the SOURCE blocks this is based on, e.g. ["jesc1-ch11-004"]');
const Cited = z.object({ text: z.string(), source_ids: sourceIds });

export const Segment = z.object({
  start_minute: z.number().describe("Minute this part starts (the first part starts at 0)"),
  end_minute: z.number().describe("Minute this part ends (= the next part's start; the last part ends at the total)"),
  phase: z.enum(PHASES),
  topic: z.string().describe("Which of the teacher's topics this part is about (or 'all' for opening and closing parts)"),
  title: z.string().describe("Short name for this part, e.g. 'Mystery of the dimming bulb'"),
  goal: z.string().describe("What students should be able to do or understand by the end of this part"),
  teacher_does: z.string().describe("What the teacher does, step by step, in 1-3 sentences"),
  say_this: z.array(Cited).describe("1-4 lines the teacher can say: conversational, asks before telling; every fact cited"),
  students_do: z.string().describe("What EVERY student is doing during this part (never just 'listen')"),
  interaction: z.enum(INTERACTIONS).describe("The main way students take part"),
  check: z.string().describe("A quick question to check understanding before moving on"),
  if_no_materials: z
    .string()
    .describe("If this part uses any object or equipment: how to do it with only the blackboard and the students themselves; empty if it needs nothing"),
  watch_for: z
    .object({
      risk: z.string().describe("Where attention may slip in this part, and why"),
      prevent: z.string().describe("What to do so it does not happen"),
    })
    .describe("The distraction risk in this part"),
  research_ids: z.array(z.string()).describe("RESEARCH FINDINGS ids this part applies; only ids given in the request"),
});

export const SessionPlanSchema = z.object({
  language: z.enum(["en", "hi", "ta"]),
  title: z.string().describe("A title for the session, in the plan's language"),
  in_syllabus: z.boolean().describe("false if the SOURCES do not cover the topics"),
  learning_outcomes: z.array(z.string()).min(2).describe("2-5 outcomes: 'Students will be able to <observable verb> ...', covering every topic"),
  materials: z.array(z.string()).describe("Only things the teacher said they have (see CLASSROOM RESOURCES); empty if only the blackboard"),
  board_plan: z.string().describe("How to divide the blackboard for this session"),
  segments: z
    .array(Segment)
    .min(3)
    .describe("The whole period, in order, back to back from minute 0 to the total; no part longer than 10 minutes without student interaction"),
  support: z
    .object({
      struggling: z.string().describe("How to help students who fall behind, during the class"),
      fast_finishers: z.string().describe("A challenge for students who finish early, so they do not drift"),
    })
    .describe("Keeping every student engaged"),
  exit_ticket: z.array(z.string()).min(1).describe("1-3 questions every student answers from memory at the end"),
  homework: z.string().describe("Short recall-based homework that brings back today's ideas (and an earlier one), not rereading"),
  next_class_hook: z.string().describe("A question to end on that the next class answers"),
  research_ids: z.array(z.string()).describe("All RESEARCH FINDINGS ids the plan applies"),
});

export type SessionPlan = z.infer<typeof SessionPlanSchema>;
export type PlanSegment = z.infer<typeof Segment>;

export function planJsonSchema() {
  return z.toJSONSchema(SessionPlanSchema, { target: "draft-7" });
}

/** Facts in the plan that must be grounded in the sources: the lines the teacher will say. */
export function planClaims(plan: SessionPlan): Claim[] {
  return plan.segments.flatMap((s) =>
    s.say_this.filter((l) => l.text.trim()).map((l) => ({ section: "lesson_plan" as const, text: l.text, source_ids: l.source_ids })),
  );
}

/**
 * Make the timeline add up: parts back to back from 0 to `total`, keeping each part's share of the time.
 * Models sometimes leave gaps, overlap parts or miss the total by a few minutes.
 * Returns the fixed segments and how many minutes had to move.
 */
export function fixTimeline<T extends { start_minute: number; end_minute: number }>(segments: T[], total: number): { segments: T[]; moved: number } {
  if (!segments.length) return { segments, moved: 0 };
  const sorted = [...segments].sort((a, b) => a.start_minute - b.start_minute);
  const lengths = sorted.map((s) => Math.max(1, s.end_minute - s.start_minute));
  const sum = lengths.reduce((a, b) => a + b, 0);
  // Scale to the total with the largest-remainder method, every part at least 1 minute.
  const exact = lengths.map((l) => (l * total) / sum);
  const out = exact.map((x) => Math.max(1, Math.floor(x)));
  let diff = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => ({ i, r: x - Math.floor(x) })).sort((a, b) => b.r - a.r);
  for (let k = 0; diff > 0; k = (k + 1) % order.length, diff--) out[order[k].i]++;
  for (let k = order.length - 1; diff < 0; k = (k - 1 + order.length) % order.length) {
    if (out[order[k].i] > 1) {
      out[order[k].i]--;
      diff++;
    }
  }
  let t = 0;
  let moved = 0;
  const fixed = sorted.map((s, i) => {
    const start = t;
    t += out[i];
    moved = Math.max(moved, Math.abs(s.start_minute - start), Math.abs(s.end_minute - t));
    return { ...s, start_minute: start, end_minute: t };
  });
  return { segments: fixed, moved };
}
