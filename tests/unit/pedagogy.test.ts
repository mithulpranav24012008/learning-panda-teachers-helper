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
