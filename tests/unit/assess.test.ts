import { describe, expect, it } from "vitest";
import { applyBlueprint, difficultyCounts, testKeyItems, homeworkKeyItems } from "@/agent/assess";
import { blueprint, paperBlueprint, totalMarks, type PaperFormat, type TestPaper, type Homework } from "@/agent/assess-schema";
import { HomeworkRequestBody, TestRequestBody } from "@/lib/api/schemas";

const ALL: PaperFormat[] = ["mcq", "assertion_reason", "short_answer", "long_answer", "case_based"];
const sum = (rows: { count: number; marks: number }[]) => rows.reduce((a, r) => a + r.count * r.marks, 0);

describe("paper blueprint", () => {
  it("adds up exactly for every total with the full CBSE mix", () => {
    for (let total = 5; total <= 100; total++) expect(sum(paperBlueprint(total, ALL)), `total ${total}`).toBe(total);
  });

  it("adds up exactly for every mix whenever the total is reachable", () => {
    const mixes: PaperFormat[][] = [["mcq"], ["short_answer"], ["short_answer", "long_answer"], ["long_answer", "case_based"], ["assertion_reason", "case_based"], ["mcq", "long_answer"]];
    for (const mix of mixes) {
      for (let total = 10; total <= 60; total++) {
        const rows = paperBlueprint(total, mix);
        // 4- and 5-mark only: every total from 12 up is reachable; 5-mark only: multiples of 5.
        const reachable = !(mix.length === 1 && mix[0] === "long_answer") && !(mix.join() === "long_answer,case_based" && [11, 14, 19].includes(total));
        if (reachable) expect(sum(rows), `${mix.join("+")} ${total}`).toBe(total);
        expect(sum(rows)).toBeLessThanOrEqual(total);
      }
    }
  });

  it("keeps CBSE section order and uses each allowed format", () => {
    const rows = paperBlueprint(40, ALL);
    expect(rows.map((r) => r.format)).toEqual(ALL);
    expect(paperBlueprint(10, ["long_answer", "case_based"])).toEqual([{ format: "long_answer", marks: 5, count: 2 }]);
  });
});

const q = (marks: number, extra = {}) => ({ question: "q", options: [], marks, difficulty: "medium" as const, level: "apply" as const, chapter: "Electricity", topic: "", answer: { text: "a", source_ids: [] }, marking_points: [], ...extra });
const paper = (sections: TestPaper["sections"]): TestPaper => ({ language: "en", title: "T", in_syllabus: true, general_instructions: ["a", "b"], sections });

describe("applying the blueprint", () => {
  it("sets every question's marks from the plan, so the total is right", () => {
    const t = paper([
      { name: "Section A", title: "MCQ", format: "mcq", questions: [q(3), q(0)] },
      { name: "Section B", title: "Long", format: "long_answer", questions: [q(2, { chapter: "Magnetism" })] },
    ]);
    const { test, mismatched } = applyBlueprint(t, [
      { format: "mcq", count: 2, marks: 1 },
      { format: "long_answer", count: 1, marks: 5 },
    ]);
    expect(totalMarks(test)).toBe(7);
    expect(mismatched).toBe(0);
    expect(blueprint(test).byChapter).toEqual([["Electricity", 2], ["Magnetism", 5]]);
  });

  it("numbers objective questions through the whole paper for the answer check", () => {
    const t = paper([
      { name: "A", title: "MCQ", format: "mcq", questions: [q(1, { question: "Which?" }), q(1, { question: "Which else?" })] },
      { name: "B", title: "Short", format: "short_answer", questions: [q(2, { question: "Why?" }), q(2, { question: "Calculate the resistance of a 4 ohm and 6 ohm pair." })] },
    ]);
    expect(testKeyItems(t).map((k) => k.id)).toEqual([1, 2, 4]);
    const hw = { questions: [{ type: "mcq" }, { type: "short_answer" }, { type: "numerical" }].map((x) => ({ ...x, question: "q", options: [], answer: { text: "a", source_ids: [] } })) } as unknown as Homework;
    expect(homeworkKeyItems(hw).map((k) => k.id)).toEqual([1, 3]);
  });
});

describe("homework and test requests", () => {
  it("validate chapters, time, marks and kinds of question", () => {
    const hw = { chapters: ["jesc1:11"], questions: 6, easy: 3, challenging: 1, language: "en" };
    expect(HomeworkRequestBody.parse(hw)).toMatchObject({ include_review: true });
    expect(HomeworkRequestBody.safeParse({ ...hw, chapters: [] }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...hw, chapters: ["jesc1:1", "jesc1:2", "jesc1:3", "jesc1:4", "jesc1:5"] }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...hw, chapters: ["Electricity"] }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...hw, questions: 1 }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...hw, questions: 21 }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...hw, easy: 4, challenging: 3 }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...hw, easy: 3, challenging: 3 }).success).toBe(true);
    expect(HomeworkRequestBody.safeParse({ ...hw, easy: -1 }).success).toBe(false);
    const sec = { format: "mcq", count: 5, marks: 1, easy: 2, challenging: 1 };
    const t = { chapters: ["jesc1:11"], sections: [sec], minutes: 40, language: "hi" };
    expect(TestRequestBody.safeParse(t).success).toBe(true);
    expect(TestRequestBody.safeParse({ ...t, sections: [] }).success).toBe(false);
    expect(TestRequestBody.safeParse({ ...t, sections: [{ ...sec, easy: 4, challenging: 2 }] }).success).toBe(false);
    expect(TestRequestBody.safeParse({ ...t, sections: [{ ...sec, format: "essay" }] }).success).toBe(false);
    expect(TestRequestBody.safeParse({ ...t, sections: [{ ...sec, count: 30, marks: 4 }] }).success).toBe(false); // 120 marks
  });
});

describe("chapter topics", async () => {
  const { topicsFromChunks, tidyTitle } = await import("@/lib/syllabus/topics");

  it("tidy titles printed in capitals", () => {
    expect(tidyTitle("ELECTRIC CURRENT AND CIRCUIT")).toBe("Electric Current and Circuit");
    expect(tidyTitle("What did Liberal Nationalism Stand for?")).toBe("What did Liberal Nationalism Stand for?");
  });

  it("find numbered sections with their passages, skipping activities, figures and exercises", () => {
    const chunks = [
      { id: "c1", text: "## CHAPTER\nIntro text\n### 11.1 ELECTRIC CURRENT AND CIRCUIT\nbody" },
      { id: "c2", text: "more body\n### Activity 11.1\nsteps\n### Fig. 11.2" },
      { id: "c3", text: "### 11.5 FA\n### CTORS ON WHICH THE RESISTANCE OF A\n### CONDUCTOR DEPENDS\nbody" },
      { id: "c4", text: "### 11.6.1 Resistors in Series\nbody\n### EXERCISE 11.1\nq" },
    ];
    const t = topicsFromChunks(chunks, 11);
    expect(t.map((x) => [x.id, x.title])).toEqual([
      ["11.1", "Electric Current and Circuit"],
      ["11.5", "Factors on Which the Resistance of a Conductor Depends"],
      ["11.6.1", "Resistors in Series"],
    ]);
    expect(t[0].chunkIds).toEqual(["c1", "c2", "c3"]);
    expect(t[2].chunkIds).toEqual(["c4"]);
    // "Solution of …" is a real section in Chapter 4, not a worked solution.
    expect(topicsFromChunks([{ id: "a", text: "### 4.2 Quadratic Equations" }, { id: "b", text: "### Solution :\n### 4.3 Solution of a Quadratic Equation by Factorisation" }], 4).map((x) => x.id)).toEqual(["4.2", "4.3"]);
  });

  it("fall back to headings printed in capitals, and find none in a story", () => {
    const geo = topicsFromChunks(
      [
        { id: "g1", text: "### DEVELOPMENT OF RESOURCES\ntext\n### Sustainable development" },
        { id: "g2", text: "### RESOURCE PLANNING\n### EXERCISES\n### LAND DEGRADATION AND CONSERVATION\n### MEASURES" },
      ],
      1,
    );
    expect(geo.map((x) => x.title)).toEqual(["Development of Resources", "Resource Planning", "Land Degradation and Conservation Measures"]);
    expect(topicsFromChunks([{ id: "s", text: "### The Last Lesson\n### Alphonse Daudet\nIt was a story." }], 1)).toEqual([]);
  });

  it("are accepted per chapter in homework and test requests", () => {
    const base = { chapters: ["jesc1:11"], questions: 5, easy: 2, challenging: 1, language: "en" };
    expect(HomeworkRequestBody.safeParse({ ...base, topics: { "jesc1:11": ["11.4", "11.6.1"] } }).success).toBe(true);
    expect(HomeworkRequestBody.safeParse({ ...base, topics: { "jesc1:11": ["Ohm's law"] } }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...base, topics: { "not a chapter": ["11.4"] } }).success).toBe(false);
  });
});

describe("homework difficulty split", () => {
  it("counts questions by difficulty", () => {
    const h = { questions: ["easy", "easy", "medium", "challenging"].map((d) => ({ difficulty: d })) } as unknown as Homework;
    expect(difficultyCounts(h)).toEqual({ easy: 2, medium: 1, challenging: 1 });
  });
});

describe("test difficulty split", async () => {
  const { splitMismatches, requestMarks } = await import("@/agent/assess");
  it("adds up the marks from the kinds asked for", () => {
    expect(requestMarks({ chapters: [], minutes: 40, language: "en", sections: [{ format: "mcq", count: 5, marks: 1, easy: 2, challenging: 1 }, { format: "long_answer", count: 2, marks: 5, easy: 0, challenging: 1 }] })).toBe(15);
  });
  it("reports sections whose split differs from the request", () => {
    const t = paper([{ name: "Section A", title: "MCQ", format: "mcq", questions: [q(1, { difficulty: "easy" }), q(1, { difficulty: "easy" }), q(1, { difficulty: "challenging" })] }]);
    expect(splitMismatches(t, [{ format: "mcq", count: 3, marks: 1, easy: 2, challenging: 1 }])).toEqual([]);
    expect(splitMismatches(t, [{ format: "mcq", count: 3, marks: 1, easy: 1, challenging: 1 }])).toEqual(["Section A (2/0/1 instead of 1/1/1)"]);
    expect(blueprint(t).byDifficulty).toEqual([["easy", 2], ["challenging", 1]]);
  });
});

describe("questions by topic", () => {
  it("lists topics in the blueprint and finds sections short of their topic count", async () => {
    const { blueprint } = await import("@/agent/assess-schema");
    const { topicMismatches } = await import("@/agent/assess");
    const t = paper([
      { name: "Section A", title: "MCQ", format: "mcq", questions: [q(1, { topic: "11.4 Ohm's Law" }), q(1, { topic: "11.4 Ohm's Law" }), q(1)] },
      { name: "Section B", title: "Short", format: "short_answer", questions: [q(3, { topic: "11.6.1 Resistors in Series" })] },
    ]);
    expect(blueprint(t).byTopic).toEqual([["11.4 Ohm's Law", 2], ["11.6.1 Resistors in Series", 3]]);
    const labels = (a: { chapter: string; topic?: string }) => (a.topic === "11.4" ? "11.4 Ohm's Law" : "11.6.1 Resistors in Series");
    const sections = [
      { format: "mcq" as const, count: 3, marks: 1, easy: 1, challenging: 0, topics: [{ chapter: "jesc1:11", topic: "11.4", count: 2 }] },
      { format: "short_answer" as const, count: 1, marks: 3, easy: 0, challenging: 0, topics: [{ chapter: "jesc1:11", topic: "11.6.1", count: 2 }] },
    ];
    expect(topicMismatches(t, sections, labels)).toEqual(["Section B: 1 of 2 on 11.6.1 Resistors in Series"]);
  });

  it("rejects topic counts above a kind's total or outside the chosen chapters", async () => {
    const { TestRequestBody } = await import("@/lib/api/schemas");
    const base = { chapters: ["jesc1:11"], minutes: 40, language: "en" as const };
    const sec = (topics: { chapter: string; topic?: string; count: number }[]) => ({ format: "mcq", count: 3, marks: 1, easy: 1, challenging: 0, topics });
    expect(TestRequestBody.safeParse({ ...base, sections: [sec([{ chapter: "jesc1:11", topic: "11.4", count: 2 }])] }).success).toBe(true);
    expect(TestRequestBody.safeParse({ ...base, sections: [sec([{ chapter: "jesc1:11", topic: "11.4", count: 4 }])] }).success).toBe(false);
    expect(TestRequestBody.safeParse({ ...base, sections: [sec([{ chapter: "jesc1:12", count: 1 }])] }).success).toBe(false);
  });
});
