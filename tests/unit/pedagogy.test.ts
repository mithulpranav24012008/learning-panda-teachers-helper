import { describe, expect, it } from "vitest";
import { MISCONCEPTIONS, REFERENCES, misconceptionsFor, researchBlock } from "@/lib/pedagogy/misconceptions";
import { BLOOM_LEVELS } from "@/lib/pedagogy/levels";
import { checkResearchIds } from "@/agent/generate";
import { kitSchemaFor, type Kit } from "@/agent/schema";
import { summarise } from "../../scripts/eval/ratings";

const hit = (book_code: string, chapter: number, pair_book_code: string | null = null) => ({ book_code, chapter, pair_book_code });

describe("research misconceptions", () => {
  it("have unique ids, known chapters and checked references", () => {
    const ids = MISCONCEPTIONS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of MISCONCEPTIONS) {
      expect(m.chapters.length).toBeGreaterThan(0);
      for (const c of m.chapters) expect(c).toMatch(/^[a-z]{4}\d:\d+$/);
      for (const r of m.refs) expect(REFERENCES[r]).toBeDefined();
      expect(["abstract", "topic"]).toContain(m.check);
    }
    for (const r of Object.values(REFERENCES)) {
      expect(r.url).toMatch(/^https:\/\/(doi\.org\/10\.|openlibrary\.org\/isbn\/)/);
    }
  });

  it("are matched by chapter, including the Hindi-medium edition", () => {
    expect(misconceptionsFor([hit("jesc1", 11)]).map((m) => m.id)).toContain("elec-current-used-up");
    expect(misconceptionsFor([hit("jhsc1", 11, "jesc1")]).map((m) => m.id)).toContain("elec-current-used-up");
    expect(misconceptionsFor([hit("jess3", 1)])).toEqual([]);
    expect(researchBlock([])).toBe("");
    expect(researchBlock(misconceptionsFor([hit("jesc1", 5)]))).toContain("[plant-food-from-soil]");
  });

  it("keeps only research ids that were given for these sources", () => {
    const kit = {
      language: "en",
      topic: "Electricity",
      in_syllabus: true,
      grade_note: "",
      misconceptions: [
        { wrong: "a", correct: "b", source_ids: [], research_id: "elec-current-used-up" },
        { wrong: "c", correct: "d", source_ids: [], research_id: "plant-food-from-soil" },
        { wrong: "e", correct: "f", source_ids: [], research_id: "made-up-study" },
      ],
    } as Kit;
    const sources = [{ ...hit("jesc1", 11), id: "x" }] as unknown as Parameters<typeof checkResearchIds>[1];
    expect(checkResearchIds(kit, sources).misconceptions!.map((m) => m.research_id)).toEqual(["elec-current-used-up", "", ""]);
  });
});

describe("kit schema", () => {
  it("requires learning outcomes and a Bloom level and format on every exam question", () => {
    const schema = kitSchemaFor(["exam"]);
    const base = { language: "en", topic: "t", in_syllabus: true, grade_note: "", learning_outcomes: ["Students will be able to explain t."] };
    const q = (level: string) => ({ marks: 1, question: "q", level, format: "mcq" });
    const exam = { questions: [q("remember"), q("understand"), q("apply"), q("analyse")], model_answer: { question: "q", points: ["p"] } };
    expect(schema.safeParse({ ...base, exam }).success).toBe(true);
    expect(schema.safeParse({ ...base, exam: { ...exam, questions: [...exam.questions.slice(1), q("memorise")] } }).success).toBe(false);
    expect(schema.safeParse({ ...base, learning_outcomes: undefined, exam }).success).toBe(false);
    expect(BLOOM_LEVELS).toHaveLength(6);
  });
});

describe("teacher ratings report", () => {
  it("counts yes answers per checklist item, skipping unanswered ones", () => {
    const rows = summarise([
      { answers: { accurate: true, ready: false }, comment: "" },
      { answers: { accurate: true, ready: true, level: true }, comment: "" },
    ]);
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(by.accurate).toMatchObject({ n: 2, yes: 2 });
    expect(by.ready).toMatchObject({ n: 2, yes: 1 });
    expect(by.level).toMatchObject({ n: 1, yes: 1 });
    expect(by.thinking).toMatchObject({ n: 0, yes: 0 });
  });
});

describe("engagement section", () => {
  const engagement = {
    why_students_drift: [
      { reason: "Feels abstract", fix: "Start from a torch" },
      { reason: "Long derivation", fix: "One step at a time" },
    ],
    hook: { kind: "everyday_mystery", text: "Why does a torch go dark?", payoff: "After Ohm's law", source_ids: ["jesc1-ch11-002"] },
    why_it_matters: ["Your electricity bill"],
    teacher_talk: [
      { text: "a", source_ids: ["jesc1-ch11-002"] },
      { text: "b", source_ids: [] },
      { text: "c", source_ids: ["jesc1-ch11-024"] },
      { text: "d", source_ids: [] },
    ],
    attention_resets: [
      { at_minute: 8, kind: "quick_poll", prompt: "p" },
      { at_minute: 18, kind: "turn_and_explain", prompt: "p" },
      { at_minute: 28, kind: "show_me_board", prompt: "p" },
    ],
    cliffhanger: "What if we add a bulb?",
  };
  const base = { language: "en", topic: "t", in_syllabus: true, grade_note: "", learning_outcomes: ["x"] };

  it("validates, and rejects unknown hook or reset kinds and too few resets", () => {
    const schema = kitSchemaFor(["engagement"]);
    expect(schema.safeParse({ ...base, engagement }).success).toBe(true);
    expect(schema.safeParse({ ...base, engagement: { ...engagement, hook: { ...engagement.hook, kind: "joke" } } }).success).toBe(false);
    expect(schema.safeParse({ ...base, engagement: { ...engagement, attention_resets: engagement.attention_resets.slice(0, 2) } }).success).toBe(false);
  });

  it("sends the hook and every teacher line to the fact checker", async () => {
    const { claimsOf } = await import("@/agent/schema");
    const claims = claimsOf({ ...base, engagement } as Kit).filter((c) => c.section === "engagement");
    expect(claims.map((c) => c.text)).toEqual(["Why does a torch go dark?", "a", "b", "c", "d"]);
  });
});

describe("engagement requests", () => {
  it("search for the topic, not the classroom words", async () => {
    const { queryTerms } = await import("@/lib/search/query-terms");
    expect(queryTerms("My students get bored in Electricity. How do I hook them?")).toEqual(["electricity"]);
    expect(queryTerms("प्रकाश संश्लेषण को रोचक ढंग से कैसे पढ़ाएँ? बच्चों का ध्यान भटक जाता है।")).toEqual(["प्रकाश", "संश्लेषण"]);
  });
});

describe("hook in every kit", () => {
  it("adds the engagement section to every kind of request, right after the simple explanation", async () => {
    const { SECTIONS_BY_INTENT } = await import("@/agent/generate");
    for (const [intent, sections] of Object.entries(SECTIONS_BY_INTENT)) {
      expect(sections, intent).toContain("engagement");
      expect(sections.indexOf("engagement"), intent).toBe(sections.indexOf("simple_explanation") + 1);
      expect(sections.filter((x) => x === "engagement"), intent).toHaveLength(1);
    }
  });

  it("asks for a hook on the exact request", async () => {
    const { buildUserMessage } = await import("@/agent/generate");
    const msg = buildUserMessage(
      { query: "Find the resistance if V = 12 V and I = 2 A", intent: "numerical", language: "en", classLevel: 10, requestedClass: null, followUp: null, sources: [] },
      ["simple_explanation", "engagement", "numerical"],
    );
    expect(msg).toContain('HOOK THE CLASS: write the engagement section for exactly this request ("Find the resistance if V = 12 V and I = 2 A")');
  });
});
