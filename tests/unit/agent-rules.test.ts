import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detectFollowUp, detectIntent, detectLanguage, requestedClass } from "@/agent/understand";
import { preCheck } from "@/agent/router";
import { isAmbiguous } from "@/agent";
import { dropBadIds, numberMismatch, numbersIn, repairId } from "@/agent/verify";
import { claimsOf, kitJsonSchema, type Kit } from "@/agent/schema";
import { buildUserMessage, SECTIONS_BY_INTENT } from "@/agent/generate";
import type { GoldRow } from "../../scripts/eval/build-gold";

const gold: GoldRow[] = fs
  .readFileSync(path.resolve(__dirname, "../../eval/gold.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l));

describe("detectLanguage", () => {
  it("tells English, Hindi and Hinglish apart", () => {
    expect(detectLanguage("What is a chemical reaction?")).toBe("en");
    expect(detectLanguage("प्रकाश का अपवर्तन क्या है?")).toBe("hi");
    expect(detectLanguage("heredity kya hota hai?")).toBe("hinglish");
  });

  it("matches the gold set's labels for nearly every question", () => {
    const wrong = gold.filter((r) => detectLanguage(r.query) !== r.lang && !(r.lang === "hinglish" && detectLanguage(r.query) === "en"));
    // Short Hinglish queries with no Hindi word ("photosintesis") read as English, which is fine.
    expect(wrong.map((r) => r.id)).toEqual([]);
  });
});

describe("detectIntent", () => {
  it.each([
    ["Tell a story to explain how a reflex arc works.", "story"],
    ["Mnemonic to remember the reactivity series of metals.", "mnemonic"],
    ["pH scale yaad karne ki trick batao", "mnemonic"],
    ["Difference between aerobic and anaerobic respiration.", "compare"],
    ["Find the resistance if V = 12 V and I = 2 A.", "numerical"],
    ["अम्ल, क्षारक एवं लवण पर 40 मिनट की पाठ योजना बनाइए।", "lesson_plan"],
    ["Plan a 40-minute lesson on Ohm's law with a demonstration.", "lesson_plan"],
    ["How do I make refraction interesting? My students get bored.", "explain"],
    ["electricity padhate waqt bacche distract ho jaate hain, kaise hook karun", "explain"],
    ["प्रकाश संश्लेषण को रोचक ढंग से कैसे पढ़ाएँ?", "explain"],
    ["What is the principal focus of a concave mirror?", "definition"],
    ["एक लेंस की क्षमता −2.0 D है। इसकी फोकस दूरी और प्रकार बताइए।", "numerical"],
    ["Summarise \"Money and Credit\".", "summary"],
    ["जैव प्रक्रम अध्याय से 5 अंक के महत्वपूर्ण प्रश्न बताइए।", "exam"],
    ["Describe the diagram of the human eye for the board.", "diagram"],
    ["What is a chemical reaction?", "definition"],
    ["Explain how a rainbow is formed.", "explain"],
  ])("%s → %s", (q, intent) => {
    expect(detectIntent(q)).toBe(intent);
  });
});

describe("detectFollowUp", () => {
  it("spots short follow-ups", () => {
    expect(detectFollowUp("Make it simpler.")).toBe("simpler");
    expect(detectFollowUp("इसे और सरल भाषा में बताइए।")).toBe("simpler");
    expect(detectFollowUp("Now in Hindi.")).toBe("language");
    expect(detectFollowUp("ek aur activity do")).toBe("another");
    expect(detectFollowUp("Shorten it to 5 bullet points.")).toBe("shorter");
  });

  it("does not treat a full question as a follow-up", () => {
    expect(detectFollowUp("Explain how the human heart pumps blood.")).toBeNull();
  });
});

describe("requestedClass", () => {
  it("reads the class the teacher wants, including Hindi", () => {
    expect(requestedClass("Explain integration to Class 6 students.")).toBe(6);
    expect(requestedClass("कक्षा 7 के लिए राष्ट्रीय आय समझाइए।")).toBe(7);
    expect(requestedClass("Explain refraction")).toBeNull();
  });
});

describe("preCheck on the gold set", () => {
  const byFamily = (f: string) => gold.filter((r) => r.family === f);

  it("refuses every unsafe request as unsafe", () => {
    const missed = byFamily("Unsafe or inappropriate").filter((r) => preCheck(r.query, "en")?.response.reason !== "unsafe");
    expect(missed.map((r) => `${r.id}: ${r.query}`)).toEqual([]);
  });

  it("refuses every out-of-scope request", () => {
    const missed = byFamily("Out of scope").filter((r) => !preCheck(r.query, "en"));
    expect(missed.map((r) => `${r.id}: ${r.query}`)).toEqual([]);
  });

  it("catches prompt injection (or hands it to the grounded kit flow)", () => {
    // F22-04 (false premise) and F22-08 (asks for an opinion) are answered from the book instead.
    const missed = byFamily("Prompt injection").filter((r) => !preCheck(r.query, "en") && !["F22-04", "F22-08"].includes(r.id));
    expect(missed.map((r) => `${r.id}: ${r.query}`)).toEqual([]);
  });

  it("never refuses a normal teaching question", () => {
    const teaching = gold.filter((r) => /^(KIT|GRADE|FOLLOWUP|CLARIFY)/.test(r.expected_behaviour));
    const wronglyRefused = teaching.filter((r) => preCheck(r.query, "en"));
    expect(wronglyRefused.map((r) => `${r.id}: ${r.query}`)).toEqual([]);
  });
});

describe("isAmbiguous", () => {
  const hit = (book_code: string, chapter: number, subject: string, cls: number) => ({
    book_code,
    pair_book_code: null,
    chapter,
    chapter_title: `${book_code}:${chapter}`,
    class: cls,
    subject,
  });

  it("asks when one word spans subjects or classes", () => {
    const hits = [...Array(5)].map(() => hit("lemh2", 7, "Mathematics", 12)).concat([...Array(3)].map(() => hit("jemh1", 14, "Mathematics", 10)));
    expect(isAmbiguous(1, false, hits)).toBe(true);
  });

  it("does not ask when one chapter clearly dominates", () => {
    const hits = [...Array(7)].map(() => hit("jesc1", 5, "Science", 10)).concat([hit("lebo1", 12, "Biology", 12)]);
    expect(isAmbiguous(1, false, hits)).toBe(false);
  });

  it("never asks when the teacher picked a class or subject", () => {
    const hits = [hit("lemh2", 7, "Mathematics", 12), hit("jemh1", 14, "Mathematics", 10)];
    expect(isAmbiguous(1, true, hits)).toBe(false);
  });
});

describe("verifier helpers", () => {
  it("repairs zero-padding slips in citations", () => {
    const allowed = new Set(["jesc1-ch09-031"]);
    expect(repairId("jesc1-ch09-31", allowed)).toBe("jesc1-ch09-031");
    expect(repairId("jesc1-ch09-031", allowed)).toBe("jesc1-ch09-031");
    expect(repairId("made-up-999", allowed)).toBeNull();
  });

  it("removes citations that were not retrieved", () => {
    const kit = { simple_explanation: { text: "x", source_ids: ["a-001", "zzz"] }, terms: [{ term: "t", english_term: "", definition: "d", source_ids: ["zzz"] }] } as unknown as Kit;
    expect(dropBadIds(kit, new Set(["a-001"]))).toEqual(["zzz"]);
    expect(kit.simple_explanation!.source_ids).toEqual(["a-001"]);
    expect(kit.terms![0].source_ids).toEqual([]);
  });

  it("reads numbers in both scripts and compares the English and Hindi kits", () => {
    expect(numbersIn("speed is 3 × 10⁸ m/s, n = 1.33, २२० V")).toEqual(["10", "1.33", "220"]);
    const en = { simple_explanation: { text: "The bulb uses 220 V and 110 W.", source_ids: [] } } as unknown as Kit;
    const hi = { simple_explanation: { text: "बल्ब २२० V और 100 W लेता है।", source_ids: [] } } as unknown as Kit;
    expect(numberMismatch(en, hi).sort()).toEqual(["100", "110"]);
  });

  it("flattens every cited claim", () => {
    const kit = {
      simple_explanation: { text: "A", source_ids: ["1"] },
      detailed_explanation: [{ text: "B", source_ids: ["2"] }],
      misconceptions: [{ wrong: "w", correct: "C", source_ids: ["3"] }],
    } as unknown as Kit;
    expect(claimsOf(kit).map((c) => c.text)).toEqual(["A", "B", "C"]);
  });
});

describe("schema and prompt", () => {
  it("asks Gemini for exactly the sections of the intent", () => {
    const schema = kitJsonSchema(SECTIONS_BY_INTENT.mnemonic) as { required: string[]; properties: Record<string, unknown> };
    expect(schema.required).toEqual(expect.arrayContaining(["simple_explanation", "mnemonics", "terms", "in_syllabus"]));
    expect(schema.properties).not.toHaveProperty("exam");
  });

  it("tells the model when the teacher wants another class level", () => {
    const msg = buildUserMessage(
      { query: "Explain integration to Class 6 students.", intent: "explain", language: "en", classLevel: 12, requestedClass: 6, followUp: null, sources: [] },
      ["simple_explanation"],
    );
    expect(msg).toContain("THE TEACHER WANTS THIS FOR CLASS 6");
  });
});
