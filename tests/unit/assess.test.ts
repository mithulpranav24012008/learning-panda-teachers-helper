import { describe, expect, it } from "vitest";
import { applyBlueprint, testKeyItems, homeworkKeyItems } from "@/agent/assess";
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

const q = (marks: number, extra = {}) => ({ question: "q", options: [], marks, level: "apply" as const, chapter: "Electricity", answer: { text: "a", source_ids: [] }, marking_points: [], ...extra });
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
    const hw = { chapters: ["jesc1:11"], minutes: 30, language: "en" };
    expect(HomeworkRequestBody.parse(hw)).toMatchObject({ difficulty: "mixed", include_review: true });
    expect(HomeworkRequestBody.safeParse({ ...hw, chapters: [] }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...hw, chapters: ["jesc1:1", "jesc1:2", "jesc1:3", "jesc1:4", "jesc1:5"] }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...hw, chapters: ["Electricity"] }).success).toBe(false);
    expect(HomeworkRequestBody.safeParse({ ...hw, minutes: 5 }).success).toBe(false);
    const t = { chapters: ["jesc1:11"], total_marks: 20, minutes: 40, formats: ["mcq"], language: "hi" };
    expect(TestRequestBody.safeParse(t).success).toBe(true);
    expect(TestRequestBody.safeParse({ ...t, formats: [] }).success).toBe(false);
    expect(TestRequestBody.safeParse({ ...t, total_marks: 200 }).success).toBe(false);
    expect(TestRequestBody.safeParse({ ...t, formats: ["essay"] }).success).toBe(false);
  });
});
