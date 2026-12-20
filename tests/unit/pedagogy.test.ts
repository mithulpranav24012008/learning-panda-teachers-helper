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
    distraction_points: [
      { at_minute: 15, moment: "Rearranging V = IR", why: "Overload", warning_signs: "Blank looks", prevent: "Say it in words first", if_it_happens: "Partner explain", research_id: "" },
      { at_minute: 5, moment: "Listing units", why: "Passive copying", warning_signs: "Heads down", prevent: "Predict first", if_it_happens: "Quick poll", research_id: "szpunar-quick-tests" },
      { at_minute: 35, moment: "Recap", why: "Winding down", warning_signs: "Packing bags", prevent: "Exit ticket", if_it_happens: "Cliffhanger", research_id: "made-up-id" },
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
    research_ids: ["szpunar-quick-tests"],
  };
  const base = { language: "en", topic: "t", in_syllabus: true, grade_note: "", learning_outcomes: ["x"] };

  it("sorts distraction points by minute and keeps only research ids that were given", () => {
    const given = [{ id: "szpunar-quick-tests" }] as unknown as Parameters<typeof checkResearchIds>[2];
    const out = checkResearchIds({ ...base, engagement } as unknown as Kit, [], given).engagement!.distraction_points;
    expect(out.map((d) => d.at_minute)).toEqual([5, 15, 35]);
    expect(out.map((d) => d.research_id)).toEqual(["szpunar-quick-tests", "", ""]);
  });

  it("requires at least three distraction points", () => {
    const schema = kitSchemaFor(["engagement"]);
    expect(schema.safeParse({ ...base, engagement: { ...engagement, distraction_points: engagement.distraction_points.slice(0, 2) } }).success).toBe(false);
  });

  it("validates, and rejects unknown hook or reset kinds and too few resets", () => {
    const schema = kitSchemaFor(["engagement"]);
    expect(schema.safeParse({ ...base, engagement }).success).toBe(true);
    expect(schema.safeParse({ ...base, engagement: { ...engagement, hook: { ...engagement.hook, kind: "joke" } } }).success).toBe(false);
    expect(schema.safeParse({ ...base, engagement: { ...engagement, attention_resets: engagement.attention_resets.slice(0, 2) } }).success).toBe(false);
  });

  it("sends the hook and every teacher line to the fact checker", async () => {
    const { claimsOf } = await import("@/agent/schema");
    const claims = claimsOf({ ...base, engagement } as unknown as Kit).filter((c) => c.section === "engagement");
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

describe("research library", () => {
  it("has unique ids, known papers, and short exact quotes", async () => {
    const { FINDINGS } = await import("@/lib/pedagogy/research-library");
    const { REFERENCES } = await import("@/lib/pedagogy/references");
    const ids = FINDINGS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FINDINGS) {
      expect(REFERENCES[f.ref], f.id).toBeDefined();
      expect(REFERENCES[f.ref].url, f.id).toMatch(/^https:\/\/doi\.org\/10\./);
      expect(f.quote.split(/\s+/).length, f.id).toBeLessThanOrEqual(30);
      expect(f.who.length, f.id).toBeGreaterThan(5);
    }
  });

  it("always picks a curiosity and an attention finding, then one finding per paper", async () => {
    const { FINDINGS } = await import("@/lib/pedagogy/research-library");
    const { pickFindings } = await import("@/lib/pedagogy/research-search");
    const memoryFirst = FINDINGS.map((f) => ({ f, score: f.area === "memory" ? 1 : 0 }));
    const picked = pickFindings(memoryFirst, 5);
    expect(picked).toHaveLength(5);
    expect(picked.some((f) => f.area === "curiosity")).toBe(true);
    expect(picked.some((f) => f.area === "attention")).toBe(true);
    expect(picked.some((f) => f.area === "memory")).toBe(true);
    expect(new Set(picked.map((f) => f.ref)).size).toBe(5);
  });

  it("keeps only the hook's research ids that were given for this request", async () => {
    const { FINDINGS } = await import("@/lib/pedagogy/research-library");
    const given = FINDINGS.filter((f) => ["szpunar-quick-tests", "kang-curiosity-recall"].includes(f.id));
    const kit = { language: "en", topic: "t", in_syllabus: true, grade_note: "", engagement: { research_ids: ["szpunar-quick-tests", "roediger-testing-effect", "invented-study", "szpunar-quick-tests"] } } as unknown as Kit;
    expect(checkResearchIds(kit, [], given).engagement!.research_ids).toEqual(["szpunar-quick-tests"]);
  });

  it("matches quotes despite dash, quote-mark and spacing differences", async () => {
    const { quoteInAbstract } = await import("../../scripts/research/check-quotes");
    expect(quoteInAbstract("ten-step  process’s end", "The Ten‐step process's END was reached.")).toBe(true);
    expect(quoteInAbstract("not in there", "The ten-step process")).toBe(false);
  });

  it("gives the model the findings with who was studied, and never as textbook sources", async () => {
    const { FINDINGS } = await import("@/lib/pedagogy/research-library");
    const { findingsBlock } = await import("@/lib/pedagogy/research-search");
    const block = findingsBlock(FINDINGS.slice(0, 2));
    expect(block).toContain(`[${FINDINGS[0].id}]`);
    expect(block).toContain("studied:");
    expect(block).toContain("must not be cited as source_ids");
  });
});

describe("source links", () => {
  const src = { id: "x", book_code: "jesc1", book_title: "Science", class: 10, subject: "Science", medium: "en" as const, chapter: 11, chapter_title: "Electricity", section: null, quality: "ok" };

  it("open the NCERT chapter PDF and the reader at the cited page", async () => {
    const { sourceLinks } = await import("@/components/kit-view");
    const links = sourceLinks({ ...src, pages: "6–7", source_url: "https://ncert.nic.in/textbook/pdf/jesc111.pdf" });
    expect(links).toEqual({ page: 6, pdf: "https://ncert.nic.in/textbook/pdf/jesc111.pdf#page=6", reader: "/syllabus/jesc1/11#page-6" });
  });

  it("replace an existing page fragment and fall back when there is no page", async () => {
    const { sourceLinks } = await import("@/components/kit-view");
    expect(sourceLinks({ ...src, pages: "9", source_url: "https://ncert.nic.in/textbook/pdf/jesc111.pdf#page=3" }).pdf).toBe("https://ncert.nic.in/textbook/pdf/jesc111.pdf#page=9");
    expect(sourceLinks({ ...src, pages: "", source_url: "https://ncert.nic.in/textbook/pdf/jesc111.pdf" })).toEqual({ page: null, pdf: "https://ncert.nic.in/textbook/pdf/jesc111.pdf", reader: "/syllabus/jesc1/11" });
    expect(sourceLinks({ ...src, chapter: null, pages: "", source_url: "https://ncert.nic.in/textbooks.php" }).reader).toBeNull();
  });
});
