"use client";

import { pick, lbl } from "@/lib/ui-text";
import { uiFor } from "@/lib/lang";
import { useMemo, useState } from "react";
import type { HomeworkResponse, TestResponse } from "@/agent/assess";
import { blueprint, totalMarks } from "@/agent/assess-schema";
import type { BloomLevel } from "@/lib/pedagogy/levels";
import { Cites, SourceList, WarningList } from "./kit-view";
import type { UiLang } from "./i18n";

const L = (ui: UiLang, en: string, hi: string, ta?: string) => pick(ui, en, hi, ta);

/** Maths as written by the model ("x^2", "a_{n}", "x^{3}") shown with real superscripts and subscripts. */
export function MathText({ text }: { text: string }) {
  const parts = text.split(/(\^\{[^}]{1,20}\}|\^[-+]?[0-9a-zA-Z]{1,4}|_\{[^}]{1,20}\}|_[0-9a-zA-Z]{1,3}(?![a-zA-Z]))/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^([\^_])\{?([^}]*)\}?$/);
        if (!m || i % 2 === 0) return p;
        return m[1] === "^" ? <sup key={i}>{m[2]}</sup> : <sub key={i}>{m[2]}</sub>;
      })}
    </>
  );
}
const OPT = ["a", "b", "c", "d", "e"];

const BLOOM: Record<BloomLevel, { en: string; hi: string }> = {
  remember: { en: "Remember", hi: "स्मरण" },
  understand: { en: "Understand", hi: "बोध" },
  apply: { en: "Apply", hi: "अनुप्रयोग" },
  analyse: { en: "Analyse", hi: "विश्लेषण" },
  evaluate: { en: "Evaluate", hi: "मूल्यांकन" },
  create: { en: "Create", hi: "सृजन" },
};

const DIFFICULTY: Record<"easy" | "medium" | "challenging", { en: string; hi: string }> = {
  easy: { en: "Easy", hi: "आसान" },
  medium: { en: "Medium", hi: "मध्यम" },
  challenging: { en: "Challenging", hi: "कठिन" },
};

const HW_TYPE: Record<string, { en: string; hi: string }> = {
  short_answer: { en: "Short answer", hi: "लघु उत्तर" },
  long_answer: { en: "Long answer", hi: "दीर्घ उत्तर" },
  numerical: { en: "Numerical", hi: "आंकिक" },
  mcq: { en: "MCQ", hi: "बहुविकल्पी" },
  fill_blank: { en: "Fill in the blank", hi: "रिक्त स्थान" },
  real_life: { en: "Real life", hi: "दैनिक जीवन" },
  diagram: { en: "Diagram", hi: "चित्र" },
  activity: { en: "Activity at home", hi: "घर पर गतिविधि" },
};

function Toolbar({ ui, showAnswers, setShowAnswers, copyText }: { ui: UiLang; showAnswers: boolean; setShowAnswers: (v: boolean) => void; copyText: () => string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <button type="button" aria-pressed={showAnswers} onClick={() => setShowAnswers(!showAnswers)} className={`rounded-pill border px-4 py-2 text-sm font-semibold ${showAnswers ? "border-brand bg-brand-tint text-brand" : "border-line bg-card hover:border-brand"}`}>
        {showAnswers ? L(ui, "Hide answers", "उत्तर छिपाएँ") : L(ui, "Show answer key", "उत्तर कुंजी दिखाएँ")}
      </button>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(copyText());
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            /* clipboard blocked */
          }
        }}
        className="rounded-pill border border-line bg-card px-4 py-2 text-sm font-semibold hover:border-brand"
      >
        {copied ? L(ui, "Copied", "कॉपी हो गया") : L(ui, "Copy", "कॉपी करें")}
      </button>
      <button type="button" onClick={() => window.print()} className="rounded-pill border border-line bg-card px-4 py-2 text-sm font-semibold hover:border-brand">
        {showAnswers ? L(ui, "Print with answers", "उत्तर सहित प्रिंट") : L(ui, "Print for students", "विद्यार्थियों के लिए प्रिंट")}
      </button>
    </div>
  );
}

/** "Check this answer" on a question an independent check disagreed with (teacher only, never printed). */
function KeyFlag({ flags, id, ui }: { flags?: { id: number; problem: string }[]; id: number; ui: UiLang }) {
  const f = flags?.find((x) => x.id === id);
  if (!f) return null;
  return (
    <p className="mt-2 rounded-xl border border-warning/50 bg-warning/10 px-3 py-2 text-sm print:hidden">
      ⚠ <strong>{L(ui, "Check this answer before use: ", "उपयोग से पहले यह उत्तर जाँचें: ")}</strong>
      <MathText text={f.problem} />
    </p>
  );
}

function Options({ options }: { options: string[] }) {
  if (!options.length) return null;
  return (
    <ol className="mt-2 grid gap-1 sm:grid-cols-2">
      {options.map((o, i) => (
        <li key={i}>
          ({OPT[i]}) <MathText text={o.replace(/^\(?[a-dA-D][).]\s*/, "")} />
        </li>
      ))}
    </ol>
  );
}

export function HomeworkView({ res }: { res: HomeworkResponse }) {
  const h = res.homework;
  const ui: UiLang = uiFor(h.language);
  const [showAnswers, setShowAnswers] = useState(false);
  const index = useMemo(() => new Map(res.sources.map((s, i) => [s.id, i + 1])), [res.sources]);
  const text = () =>
    [
      h.title,
      h.instructions,
      ...h.questions.map((q, i) => `${i + 1}. ${q.question}${q.options.length ? `\n   ${q.options.map((o, k) => `(${OPT[k]}) ${o}`).join("  ")}` : ""}${showAnswers ? `\n   Answer: ${q.answer.text}` : ""}`),
    ].join("\n\n");
  return (
    <article lang={ui} className="flex flex-col gap-4" aria-label={h.title}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold sm:text-3xl">{h.title}</h2>
          <p className="mt-1 text-sm text-muted">
            {res.meta.chapters.map((c) => (c.topics ? `${c.title} (${c.topics})` : c.title)).join(" · ")} · {h.questions.length} {L(ui, "questions", "प्रश्न")}
            {h.questions.some((q) => q.difficulty) &&
              ` (${(["easy", "medium", "challenging"] as const).map((d) => `${h.questions.filter((q) => q.difficulty === d).length} ${lbl(DIFFICULTY[d], ui).toLowerCase()}`).join(", ")})`}
            {" · "}~{h.estimated_minutes} {L(ui, "min", "मिनट")}
          </p>
        </div>
        <Toolbar ui={ui} showAnswers={showAnswers} setShowAnswers={setShowAnswers} copyText={text} />
      </header>
      <WarningList warnings={res.warnings} />
      <section className="rounded-card border border-card-border bg-card p-5 shadow-card sm:p-7">
        <p className="rounded-xl bg-brand-tint px-4 py-3 text-ink">{h.instructions}</p>
        <ol className="mt-5 flex flex-col gap-5">
          {h.questions.map((q, i) => (
            <li key={i} className="flex gap-3">
              <span className="font-display text-lg font-bold text-brand">{i + 1}.</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-1 print:hidden">
                  <span className="chip py-0.5">{(HW_TYPE[q.type] ? lbl(HW_TYPE[q.type], ui) : q.type)}</span>
                  <span className="chip chip-green py-0.5">{lbl(BLOOM[q.level], ui)}</span>
                  {q.is_review && <span className="chip chip-gold py-0.5">{L(ui, "Review", "दोहराव")}</span>}
                  {q.difficulty && <span className={`chip py-0.5 ${q.difficulty === "challenging" ? "chip-gold" : ""}`}>{lbl(DIFFICULTY[q.difficulty], ui)}</span>}
                  {/* Sheets saved before the difficulty split marked one optional challenge question. */}
                  {(q as { is_challenge?: boolean }).is_challenge && <span className="chip chip-gold py-0.5">{L(ui, "Challenge (optional)", "चुनौती (वैकल्पिक)")}</span>}
                </div>
                <p className="mt-1.5"><MathText text={q.question} /></p>
                <Options options={q.options} />
                <KeyFlag flags={res.answer_flags} id={i + 1} ui={ui} />
                {showAnswers && (
                  <p className="mt-2 rounded-xl border border-success/40 bg-success/5 px-3 py-2 text-sm">
                    <strong>{L(ui, "Answer: ", "उत्तर: ")}</strong>
                    <MathText text={q.answer.text} />
                    <Cites ids={q.answer.source_ids} index={index} />
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-6 border-t border-line pt-3 text-sm text-muted">
          <strong>{L(ui, "For parents: ", "अभिभावकों के लिए: ")}</strong>
          {h.parent_note}
        </p>
      </section>
      <div className="print:hidden">
        <SourceList sources={res.sources} ui={ui} />
      </div>
      <p className="text-xs text-muted print:hidden">
        {L(ui, "For teachers. Check the questions before handing them out.", "शिक्षकों के लिए। देने से पहले प्रश्न जाँच लें।")} · {res.meta.model} · {(res.meta.ms / 1000).toFixed(1)} s
      </p>
    </article>
  );
}

export function TestView({ res }: { res: TestResponse }) {
  const t = res.test;
  const ui: UiLang = uiFor(t.language);
  const [showAnswers, setShowAnswers] = useState(false);
  const index = useMemo(() => new Map(res.sources.map((s, i) => [s.id, i + 1])), [res.sources]);
  const total = totalMarks(t);
  const bp = blueprint(t);
  const cls = res.meta.chapters[0]?.class;
  const subject = [...new Set(res.meta.chapters.map((c) => c.subject))].join(", ");
  let n = 0;
  const text = () => {
    let k = 0;
    return [
      `${t.title}\nClass ${cls} · ${subject}${res.request.minutes ? ` · ${res.request.minutes} min` : ""} · Max. marks ${total}`,
      ...t.general_instructions.map((g) => `• ${g}`),
      ...t.sections.flatMap((s) => [
        `\n${s.name}: ${s.title}`,
        ...s.questions.map((q) => {
          k++;
          return `${k}. ${q.question} [${q.marks}]${q.options.length ? `\n   ${q.options.map((o, j) => `(${OPT[j]}) ${o}`).join("  ")}` : ""}${showAnswers ? `\n   Answer: ${q.answer.text}${q.marking_points.length ? `\n   Marking: ${q.marking_points.join("; ")}` : ""}` : ""}`;
        }),
      ]),
    ].join("\n");
  };
  return (
    <article lang={ui} className="flex flex-col gap-4" aria-label={t.title}>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-muted">
          {res.meta.chapters.map((c) => (c.topics ? `${c.title} (${c.topics})` : c.title)).join(" · ")}
        </p>
        <Toolbar ui={ui} showAnswers={showAnswers} setShowAnswers={setShowAnswers} copyText={text} />
      </div>
      <WarningList warnings={res.warnings} />
      <section className="rounded-card border border-card-border bg-card p-5 shadow-card sm:p-8">
        <header className="border-b-2 border-ink/20 pb-4 text-center">
          <h2 className="font-display text-2xl font-extrabold">{t.title}</h2>
          <p className="mt-1 text-sm">
            {L(ui, "Class", "कक्षा")} {cls} · {subject}
          </p>
          <div className="mt-2 flex justify-between text-sm font-semibold">
            {res.request.minutes ? (
              <span>
                {L(ui, "Time", "समय")}: {res.request.minutes} {L(ui, "minutes", "मिनट")}
              </span>
            ) : (
              <span />
            )}
            <span>{L(ui, "Maximum marks", "पूर्णांक")}: {total}</span>
          </div>
        </header>
        <div className="mt-4">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{L(ui, "General instructions", "सामान्य निर्देश")}</h3>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm">{t.general_instructions.map((g, i) => <li key={i}>{g}</li>)}</ol>
        </div>
        {t.sections.map((s) => (
          <section key={s.name} className="mt-6">
            <h3 className="border-b border-line pb-1 text-center font-display text-lg font-bold">
              {s.name} · {s.title}
            </h3>
            <ol className="mt-3 flex flex-col gap-4">
              {s.questions.map((q) => {
                n++;
                return (
                  <li key={n} className="flex gap-3">
                    <span className="font-bold">{n}.</span>
                    <div className="min-w-0 flex-1">
                      <p className="whitespace-pre-line"><MathText text={q.question} /></p>
                      <Options options={q.options} />
                      <KeyFlag flags={res.answer_flags} id={n} ui={ui} />
                      {showAnswers && (
                        <div className="mt-2 rounded-xl border border-success/40 bg-success/5 px-3 py-2 text-sm">
                          <p>
                            <strong>{L(ui, "Answer: ", "उत्तर: ")}</strong>
                            <MathText text={q.answer.text} />
                            <Cites ids={q.answer.source_ids} index={index} />
                          </p>
                          {q.marking_points.length > 0 && (
                            <ul className="mt-1 list-disc pl-5 text-muted">{q.marking_points.map((m, i) => <li key={i}><MathText text={m} /></li>)}</ul>
                          )}
                          <p className="mt-1 text-xs text-muted">
                            {q.difficulty ? `${lbl(DIFFICULTY[q.difficulty], ui)} · ` : ""}
                            {lbl(BLOOM[q.level], ui)} · {q.chapter}
                            {q.topic?.trim() ? ` · ${q.topic.trim()}` : ""}
                          </p>
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold" data-marks={q.marks}>[{q.marks}]</span>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </section>

      <section className="rounded-card border border-card-border bg-card p-5 shadow-card print:hidden" aria-label={L(ui, "Blueprint", "ब्लूप्रिंट")}>
        <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{L(ui, "Blueprint", "ब्लूप्रिंट")}</h3>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted">
                <th className="font-semibold">{L(ui, "Chapter", "अध्याय")}</th>
                <th className="text-right font-semibold">{L(ui, "Marks", "अंक")}</th>
              </tr>
            </thead>
            <tbody>
              {bp.byChapter.map(([c, m]) => (
                <tr key={c} className="border-t border-line">
                  <td className="py-1">{c}</td>
                  <td className="py-1 text-right">{m}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted">
                <th className="font-semibold">{L(ui, "Thinking level (Bloom)", "चिंतन स्तर (ब्लूम)")}</th>
                <th className="text-right font-semibold">{L(ui, "Marks", "अंक")}</th>
              </tr>
            </thead>
            <tbody>
              {bp.byLevel.map(([l, m]) => (
                <tr key={l} className="border-t border-line">
                  <td className="py-1">{(BLOOM[l as BloomLevel] ? lbl(BLOOM[l as BloomLevel], ui) : l)}</td>
                  <td className="py-1 text-right">{m}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {bp.byDifficulty.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted">
                  <th className="font-semibold">{L(ui, "Difficulty", "कठिनाई")}</th>
                  <th className="text-right font-semibold">{L(ui, "Marks", "अंक")}</th>
                </tr>
              </thead>
              <tbody>
                {bp.byDifficulty.map(([d, m]) => (
                  <tr key={d} className="border-t border-line">
                    <td className="py-1">{(DIFFICULTY[d as "easy" | "medium" | "challenging"] ? lbl(DIFFICULTY[d as "easy" | "medium" | "challenging"], ui) : d)}</td>
                    <td className="py-1 text-right">{m}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {(bp.byTopic?.length ?? 0) > 0 && (
            <table className="w-full text-sm" data-blueprint="topic">
              <thead>
                <tr className="text-left text-muted">
                  <th className="font-semibold">{L(ui, "Topic", "विषय")}</th>
                  <th className="text-right font-semibold">{L(ui, "Marks", "अंक")}</th>
                </tr>
              </thead>
              <tbody>
                {bp.byTopic.map(([tp, m]) => (
                  <tr key={tp} className="border-t border-line">
                    <td className="py-1">{tp}</td>
                    <td className="py-1 text-right">{m}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
      <div className="print:hidden">
        <SourceList sources={res.sources} ui={ui} />
      </div>
      <p className="text-xs text-muted print:hidden">
        {L(ui, "Practice test written for your class — not from real board papers. Check it before use.", "आपकी कक्षा के लिए लिखी गई परीक्षा — वास्तविक बोर्ड प्रश्नपत्रों से नहीं। उपयोग से पहले जाँच लें।")} · {res.meta.model} · {(res.meta.ms / 1000).toFixed(1)} s
      </p>
    </article>
  );
}
