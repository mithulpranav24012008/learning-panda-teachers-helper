import { describe, expect, it } from "vitest";
import { fixTimeline, planClaims, type SessionPlan } from "@/agent/plan-schema";
import { buildPlanMessage, cleanPlan, type PlanRequest } from "@/agent/planner";
import { PlanRequestBody } from "@/lib/api/schemas";
import { FINDINGS } from "@/lib/pedagogy/research-library";
import type { SearchHit } from "@/lib/search/types";

const seg = (start: number, end: number, extra: Partial<SessionPlan["segments"][number]> = {}) => ({
  start_minute: start,
  end_minute: end,
  phase: "explain" as const,
  topic: "Ohm's law",
  title: `Part ${start}`,
  goal: "g",
  teacher_does: "t",
  say_this: [{ text: "Current is the rate of flow of charge.", source_ids: ["jesc1-ch11-002"] }],
  students_do: "predict",
  interaction: "quick_poll" as const,
  check: "c",
  if_no_materials: "",
  watch_for: { risk: "r", prevent: "p" },
  research_ids: [],
  ...extra,
});

const plan = (segments: ReturnType<typeof seg>[]): SessionPlan => ({
  language: "en",
  title: "T",
  in_syllabus: true,
  learning_outcomes: ["a", "b"],
  materials: [],
  board_plan: "b",
  segments,
  support: { struggling: "s", fast_finishers: "f" },
  exit_ticket: ["q"],
  homework: "h",
  next_class_hook: "n",
  research_ids: [],
});

describe("fixTimeline", () => {
  it("leaves a correct timeline alone", () => {
    const { segments, moved } = fixTimeline([seg(0, 5), seg(5, 25), seg(25, 40)], 40);
    expect(segments.map((s) => [s.start_minute, s.end_minute])).toEqual([[0, 5], [5, 25], [25, 40]]);
    expect(moved).toBe(0);
  });

  it("closes gaps, fixes overlaps and scales to the total, back to back", () => {
    const { segments, moved } = fixTimeline([seg(12, 30), seg(0, 10), seg(28, 50)], 45);
    expect(segments[0].start_minute).toBe(0);
    expect(segments.at(-1)!.end_minute).toBe(45);
    for (let i = 1; i < segments.length; i++) expect(segments[i].start_minute).toBe(segments[i - 1].end_minute);
    expect(segments.every((s) => s.end_minute - s.start_minute >= 1)).toBe(true);
    expect(moved).toBeGreaterThan(0);
  });

  it("gives every part at least a minute even when squeezed", () => {
    const { segments } = fixTimeline([seg(0, 30), seg(30, 31), seg(31, 32), seg(32, 60)], 10);
    expect(segments.at(-1)!.end_minute).toBe(10);
    expect(segments.every((s) => s.end_minute - s.start_minute >= 1)).toBe(true);
  });
});

describe("cleanPlan", () => {
  const req: PlanRequest = { topics: ["Ohm's law"], minutes: 40, cls: 10, language: "hi" };
  const given = FINDINGS.filter((f) => f.id === "szpunar-quick-tests");

  it("uses the requested language, keeps only given research ids and fits the timeline to the class length", () => {
    const raw = plan([seg(0, 10, { research_ids: ["szpunar-quick-tests", "invented"] }), seg(10, 30), seg(30, 38)]);
    raw.language = "en";
    raw.research_ids = ["invented", "szpunar-quick-tests"];
    const { plan: out } = cleanPlan(JSON.stringify(raw), req, given);
    expect(out.language).toBe("hi");
    expect(out.segments[0].research_ids).toEqual(["szpunar-quick-tests"]);
    expect(out.research_ids).toEqual(["szpunar-quick-tests"]);
    expect(out.segments.at(-1)!.end_minute).toBe(40);
  });

  it("rejects a plan that does not match the schema", () => {
    expect(() => cleanPlan(JSON.stringify({ title: "x" }), req, given)).toThrow();
  });
});

describe("plan request and message", () => {
  it("validates the class length, topics and class", () => {
    const ok = { topics: ["Ohm's law"], minutes: 40, cls: 10, language: "en" };
    expect(PlanRequestBody.safeParse(ok).success).toBe(true);
    expect(PlanRequestBody.safeParse({ ...ok, minutes: 5 }).success).toBe(false);
    expect(PlanRequestBody.safeParse({ ...ok, minutes: 200 }).success).toBe(false);
    expect(PlanRequestBody.safeParse({ ...ok, topics: [] }).success).toBe(false);
    expect(PlanRequestBody.safeParse({ ...ok, topics: ["a", "b", "c", "d", "e", "f"].map((t) => `${t}${t}`) }).success).toBe(false);
    expect(PlanRequestBody.safeParse({ ...ok, cls: 11 }).success).toBe(false);
    expect(PlanRequestBody.safeParse({ ...ok, extra: 1 }).success).toBe(false);
  });

  it("tells the model the length, every topic in order, the research and the sources", () => {
    const hit = { id: "jesc1-ch11-002", book_code: "jesc1", class: 10, subject: "Science", medium: "en", part: "chapter", chapter: 11, chapter_title: "Electricity", section: null, page_start: 2, page_end: 3, quality: "ok", pair_book_code: "jhsc1", text: "Ohm's law…" } as unknown as SearchHit;
    const msg = buildPlanMessage({ topics: ["Ohm's law", "Resistors in series"], minutes: 35, cls: 10, language: "en" }, [hit], FINDINGS.slice(0, 2));
    expect(msg).toContain("CLASS LENGTH: 35 minutes");
    expect(msg).toContain("1. Ohm's law  2. Resistors in series");
    expect(msg).toContain(`[${FINDINGS[0].id}]`);
    expect(msg).toContain("[elec-current-used-up]"); // research misconceptions for the Electricity chapter
    expect(msg).toContain('<SOURCE id="jesc1-ch11-002">');
  });

  it("checks every line the teacher will say", () => {
    const p = plan([seg(0, 20), seg(20, 30, { say_this: [] }), seg(30, 40, { say_this: [{ text: "What do you think happens?", source_ids: [] }, { text: " ", source_ids: [] }] })]);
    expect(planClaims(p).map((c) => c.text)).toEqual(["Current is the rate of flow of charge.", "What do you think happens?"]);
  });
});

describe("classroom resources", () => {
  it("default to the blackboard only, and accept a short note", () => {
    const parsed = PlanRequestBody.parse({ topics: ["Ohm's law"], minutes: 40, cls: 10, language: "en" });
    expect(parsed.resources).toBe("board");
    expect(PlanRequestBody.safeParse({ topics: ["Ohm's law"], minutes: 40, cls: 10, language: "en", resources: "projector" }).success).toBe(false);
    expect(PlanRequestBody.safeParse({ topics: ["Ohm's law"], minutes: 40, cls: 10, language: "en", resources_note: "x".repeat(121) }).success).toBe(false);
  });

  it("tell the model exactly what the teacher has", () => {
    const base = { topics: ["Ohm's law"], minutes: 40, cls: 10 as const, language: "en" as const };
    const board = buildPlanMessage({ ...base }, [], []);
    expect(board).toContain("CLASSROOM RESOURCES: ONLY a blackboard and chalk");
    expect(board).toContain("Do not plan any demonstration or activity that needs objects");
    const lab = buildPlanMessage({ ...base, resources: "lab", resources_note: "one ammeter" }, [], []);
    expect(lab).toContain("science lab equipment");
    expect(lab).toContain("The teacher also has: one ammeter.");
  });
});
