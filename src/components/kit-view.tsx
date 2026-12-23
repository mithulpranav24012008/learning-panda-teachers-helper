"use client";

import { pick, lbl } from "@/lib/ui-text";
import { printedChapter } from "@/lib/syllabus/printed-chapter";
import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Kit } from "@/agent/schema";
import { BLOOM_LEVELS, type BloomLevel, type HookKind, type QuestionFormat, type ResetKind } from "@/lib/pedagogy/levels";
import type { KitResponse, SourceRef, Warning } from "@/agent/types";
import { SECTION_LABELS, t, type UiLang } from "./i18n";
import { isEmbedded } from "@/lib/client/api";
import { LANG_NAMES, uiFor } from "@/lib/lang";
import { REFERENCES, misconceptionById } from "@/lib/pedagogy/misconceptions";
import { findingById, type Finding } from "@/lib/pedagogy/research-library";
import { publisherOf } from "@/lib/syllabus/pdf";

const ORDER = [
  "simple_explanation",
  "engagement",
  "detailed_explanation",
  "numerical",
  "examples",
  "stories",
  "mnemonics",
  "terms",
  "misconceptions",
  "activity",
  "exam",
  "lesson_plan",
  "summary",
  "diagram",
  "links",
] as const;
type Section = (typeof ORDER)[number];

/** Citation chips: [1] [2] linking to the numbered source list. */
export function Cites({ ids, index }: { ids?: string[]; index: Map<string, number> }) {
  const nums = [...new Set((ids ?? []).map((id) => index.get(id)).filter((n): n is number => n != null))].sort((a, b) => a - b);
  if (!nums.length) return null;
  return (
    <span className="ml-1 inline-flex gap-1 align-super text-[0.7rem] font-semibold">
      {nums.map((n) => (
        <a key={n} href={`#source-${n}`} className="rounded-pill bg-brand-tint px-1.5 text-brand no-underline hover:underline" aria-label={`Source ${n}`}>
          {n}
        </a>
      ))}
    </span>
  );
}

function ExtraBadge({ ui }: { ui: UiLang }) {
  return <span className="rounded-pill border border-line px-2 py-0.5 text-[0.7rem] font-semibold text-muted">{t("extra", ui)}</span>;
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-card p-4 ${className}`}>{children}</div>;
}

const BLOOM_LABELS: Record<BloomLevel, { en: string; hi: string; ta?: string }> = {
  remember: { en: "Remember", hi: "स्मरण" },
  understand: { en: "Understand", hi: "बोध" },
  apply: { en: "Apply", hi: "अनुप्रयोग" },
  analyse: { en: "Analyse", hi: "विश्लेषण" },
  evaluate: { en: "Evaluate", hi: "मूल्यांकन" },
  create: { en: "Create", hi: "सृजन" },
};

const FORMAT_LABELS: Record<QuestionFormat, { en: string; hi: string; ta?: string }> = {
  mcq: { en: "MCQ", hi: "बहुविकल्पी" },
  assertion_reason: { en: "Assertion–Reason", hi: "अभिकथन–कारण" },
  short_answer: { en: "Short answer", hi: "लघु उत्तर" },
  long_answer: { en: "Long answer", hi: "दीर्घ उत्तर" },
  case_based: { en: "Case-based", hi: "केस आधारित" },
};

const HOOK_LABELS: Record<HookKind, { en: string; hi: string; ta?: string }> = {
  puzzle: { en: "Puzzle", hi: "पहेली" },
  prediction: { en: "Predict", hi: "अनुमान" },
  surprising_fact: { en: "Surprising fact", hi: "चौंकाने वाला तथ्य" },
  everyday_mystery: { en: "Everyday mystery", hi: "रोज़ का रहस्य" },
  demo: { en: "Demonstration", hi: "प्रदर्शन" },
  story: { en: "Story", hi: "कहानी" },
};

const RESET_LABELS: Record<ResetKind, { en: string; hi: string; ta?: string }> = {
  think_pair_share: { en: "Think–pair–share", hi: "सोचो–जोड़ी–बताओ" },
  predict_then_check: { en: "Predict, then check", hi: "अनुमान, फिर जाँच" },
  quick_poll: { en: "Quick poll", hi: "त्वरित मतदान" },
  show_me_board: { en: "Show-me board", hi: "स्लेट पर दिखाओ" },
  turn_and_explain: { en: "Turn and explain", hi: "साथी को समझाओ" },
  spot_the_mistake: { en: "Spot the mistake", hi: "गलती पकड़ो" },
};

/** The main part of the hook tab: where in this lesson students tend to drift, and how to keep them. */
function DistractionPoints({ points, ui }: { points: NonNullable<Kit["engagement"]>["distraction_points"]; ui: UiLang }) {
  if (!points?.length) return null;
  return (
    <section aria-labelledby="drift-heading" className="rounded-card border-2 border-brand/40 bg-surface/70 p-5">
      <h4 id="drift-heading" className="font-display text-lg font-extrabold text-ink">
        {pick(ui, "Where students may get distracted, and how to stop it", "विद्यार्थियों का ध्यान कहाँ भटक सकता है, और कैसे रोकें")}
      </h4>
      <p className="mt-1 text-sm text-muted">
        {pick(ui, "For this lesson, in a 40-minute period, in time order.", "40 मिनट के पीरियड में, इस पाठ के लिए, समय के क्रम में।")}
      </p>
      <ol className="mt-4 flex flex-col gap-4">
        {points.map((d, i) => {
          const f = findingById(d.research_id);
          return (
            <li key={i} className="grid gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
              <span className="flex h-fit w-fit flex-col items-center rounded-2xl bg-brand-tint px-3 py-2 text-brand">
                <span className="text-[0.65rem] font-bold uppercase tracking-wide">{pick(ui, "Minute", "मिनट")}</span>
                <span className="font-display text-2xl font-extrabold leading-none">~{d.at_minute}</span>
              </span>
              <div className="min-w-0">
                <p className="font-bold text-ink">{d.moment}</p>
                <p className="mt-1 text-sm text-muted"><strong className="text-ink">{pick(ui, "Why: ", "क्यों: ")}</strong>{d.why}</p>
                <dl className="mt-3 grid gap-2 text-sm md:grid-cols-3">
                  <div className="rounded-xl border border-warning/40 bg-warning/5 p-2.5">
                    <dt className="text-xs font-bold uppercase tracking-wide text-warning">{pick(ui, "Warning signs", "संकेत")}</dt>
                    <dd className="mt-1">{d.warning_signs}</dd>
                  </div>
                  <div className="rounded-xl border border-success/40 bg-success/5 p-2.5">
                    <dt className="text-xs font-bold uppercase tracking-wide text-success">{pick(ui, "Prevent it", "पहले से रोकें")}</dt>
                    <dd className="mt-1">{d.prevent}</dd>
                  </div>
                  <div className="rounded-xl border border-line p-2.5">
                    <dt className="text-xs font-bold uppercase tracking-wide text-muted">{pick(ui, "If it happens", "अगर हो जाए")}</dt>
                    <dd className="mt-1">{d.if_it_happens}</dd>
                  </div>
                </dl>
                {f && (
                  <p className="mt-2 text-xs text-muted" lang="en">
                    📚 {f.finding}{" "}
                    <a href={REFERENCES[f.ref].url} target="_blank" rel="noreferrer" className="text-brand">
                      {REFERENCES[f.ref].short} ↗
                    </a>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** The studies behind a hook section: the finding, who was studied, and a link to the paper. */
export function ResearchBehind({ ids, ui }: { ids?: string[]; ui: UiLang }) {
  const list = (ids ?? []).map(findingById).filter((f): f is Finding => Boolean(f));
  if (!list.length) return null;
  return (
    <section aria-label={pick(ui, "The research behind this", "इसके पीछे का शोध")} className="rounded-2xl border border-line p-4 text-sm">
      <h4 className="font-bold">📚 {pick(ui, "The research behind this", "इसके पीछे का शोध")}</h4>
      <ul className="mt-2 flex flex-col gap-3" lang="en">
        {list.map((f) => {
          const r = REFERENCES[f.ref];
          return (
            <li key={f.id}>
              <p>{f.finding}</p>
              <p className="mt-0.5 text-xs text-muted">
                {r.short} · {f.who} ·{" "}
                <a href={r.url} target="_blank" rel="noreferrer" className="text-brand">
                  {pick(ui, "Paper", "शोधपत्र")} ↗
                </a>
              </p>
              <p className="mt-0.5 text-xs italic text-muted">“{f.quote}”</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted">
        {pick(ui, "Quotes are from each paper's published abstract. Most studies were with college students; adapt them to your class.", "उद्धरण शोधपत्र के प्रकाशित सार (abstract) से हैं। अधिकांश अध्ययन कॉलेज विद्यार्थियों पर हुए; इन्हें अपनी कक्षा के अनुसार ढालें।")}
      </p>
    </section>
  );
}

/** "Documented in research" note under a misconception, with the study it comes from. */
function ResearchNote({ id, ui }: { id?: string; ui: UiLang }) {
  const r = misconceptionById(id);
  if (!r) return null;
  const refs = r.refs.map((k) => REFERENCES[k]);
  return (
    <details className="mt-2 text-xs text-muted">
      <summary className="cursor-pointer font-semibold text-ink">
        📚 {pick(ui, "Documented in research", "शोध में दर्ज")}: {refs.map((x) => x.short).join("; ")}
      </summary>
      <p className="mt-1" lang="en">{r.note}</p>
      <ul className="mt-1 list-disc pl-4" lang="en">
        {refs.map((x) => (
          <li key={x.short}>
            {x.full}{" "}
            <a href={x.url} target="_blank" rel="noreferrer" className="text-brand">
              {pick(ui, "Source", "स्रोत")} ↗
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-1 italic">
        {r.check === "abstract"
          ? pick(ui, "Citation checked; this finding is stated in the paper's abstract.", "संदर्भ जाँचा गया; यह निष्कर्ष शोधपत्र के सार (abstract) में दिया गया है।")
          : pick(ui, "Citation checked, and the study is about students' ideas on this topic; this exact finding has not yet been checked against the full text.", "संदर्भ जाँचा गया और यह इसी विषय पर विद्यार्थियों की धारणाओं का अध्ययन है, पर यह विशेष निष्कर्ष अभी पूरे पाठ से नहीं जाँचा गया।")}
      </p>
    </details>
  );
}

/** How the practice questions spread across Bloom's levels. */
function BloomSpread({ levels, ui }: { levels: (BloomLevel | undefined)[]; ui: UiLang }) {
  const used = new Set(levels);
  if (!used.size) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs text-muted">
      <span className="mr-1 font-semibold">{pick(ui, "Thinking levels (Bloom):", "चिंतन स्तर (ब्लूम):")}</span>
      {BLOOM_LEVELS.map((l) => (
        <span key={l} className={`rounded-pill px-2 py-0.5 ${used.has(l) ? "bg-brand-tint font-semibold text-brand" : "border border-line"}`}>
          {lbl(BLOOM_LABELS[l], ui)}
        </span>
      ))}
    </div>
  );
}

/** "By the end, students will be able to…" for the whole kit. */
function Outcomes({ res, langs, ui }: { res: KitResponse; langs: ("en" | "hi" | "ta")[]; ui: UiLang }) {
  const lists = langs.map((l) => [l, res.kits[l]?.learning_outcomes ?? []] as const).filter(([, o]) => o.length);
  if (!lists.length) return null;
  return (
    <section className="rounded-card border border-card-border bg-card px-5 py-4 shadow-card" aria-label={pick(ui, "Learning outcomes", "अधिगम परिणाम")}>
      <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{pick(ui, "Learning outcomes", "अधिगम परिणाम")}</h3>
      <div className={`mt-2 grid gap-4 ${lists.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {lists.map(([l, o]) => (
          <ul key={l} lang={l} className="list-disc space-y-1 pl-5">{o.map((x, i) => <li key={i}>{x}</li>)}</ul>
        ))}
      </div>
    </section>
  );
}

/** Renders one section of one kit. */
function SectionBody({ kit, section, index, ui, query }: { kit: Kit; section: Section; index: Map<string, number>; ui: UiLang; query?: string }) {
  switch (section) {
    case "engagement": {
      const g = kit.engagement;
      if (!g) return null;
      const legacyDrift = (g as { why_students_drift?: { reason: string; fix: string }[] }).why_students_drift ?? [];
      return (
        <div className="flex flex-col gap-5">
          {query && (
            <p className="text-sm text-muted">
              {pick(ui, "How to hook your students on: ", "इस पर विद्यार्थियों को कैसे जोड़ें: ")}
              <q className="font-semibold text-ink">{query}</q>
            </p>
          )}
          <DistractionPoints points={g.distraction_points ?? []} ui={ui} />

          <div className="cta-band rounded-card p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-white/70">
              {pick(ui, "First 2 minutes · ", "पहले 2 मिनट · ")}
              {(HOOK_LABELS[g.hook.kind] ? lbl(HOOK_LABELS[g.hook.kind], ui) : g.hook.kind)}
            </p>
            <p className="mt-2 text-lg leading-relaxed">
              {g.hook.text}
              <Cites ids={g.hook.source_ids} index={index} />
            </p>
            <p className="mt-3 text-sm text-white/80"><strong>{pick(ui, "Pay it off: ", "जवाब कब मिलेगा: ")}</strong>{g.hook.payoff}</p>
          </div>

          <div>
            <h4 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{pick(ui, "Why it matters to them", "यह उनके लिए क्यों मायने रखता है")}</h4>
            <ul className="list-disc space-y-1 pl-5">{g.why_it_matters.map((w, i) => <li key={i}>{w}</li>)}</ul>
          </div>

          <div>
            <h4 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{pick(ui, "Say it like this", "ऐसे समझाइए (शिक्षक के शब्द)")}</h4>
            <ol className="flex flex-col gap-2">
              {g.teacher_talk.map((l, i) => (
                <li key={i} className="rounded-2xl border border-line bg-surface/60 px-4 py-2.5">
                  <span aria-hidden className="mr-2 text-brand">“</span>
                  {l.text}
                  <Cites ids={l.source_ids} index={index} />
                </li>
              ))}
            </ol>
          </div>

          <div>
            <h4 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{pick(ui, "Attention resets", "ध्यान वापस लाने के पल")}</h4>
            <ol className="relative flex flex-col gap-3 border-l-2 border-line pl-5">
              {[...g.attention_resets].sort((a, z) => a.at_minute - z.at_minute).map((r, i) => (
                <li key={i}>
                  <span className="absolute -left-[9px] mt-1.5 h-4 w-4 rounded-full border-2 border-brand bg-surface" aria-hidden />
                  <p className="font-bold">
                    {pick(ui, `Minute ${r.at_minute}`, `मिनट ${r.at_minute}`)} <span className="chip chip-green ml-1 py-0.5 align-middle">{(RESET_LABELS[r.kind] ? lbl(RESET_LABELS[r.kind], ui) : r.kind)}</span>
                  </p>
                  <p>{r.prompt}</p>
                </li>
              ))}
            </ol>
          </div>

          {/* Kits saved before distraction points existed have this shorter list instead. */}
          {legacyDrift.length > 0 && (
            <Card>
              <h4 className="font-bold">{pick(ui, "Why students drift here, and what to do", "विद्यार्थी क्यों भटकते हैं, और आप क्या करें")}</h4>
              <ul className="mt-2 flex flex-col gap-2">
                {legacyDrift.map((d, i) => (
                  <li key={i} className="grid gap-1 sm:grid-cols-2 sm:gap-4">
                    <span className="text-muted">{d.reason}</span>
                    <span><span className="font-semibold text-brand">→ </span>{d.fix}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <p className="rounded-xl border border-brand/30 bg-brand-tint px-4 py-3"><strong>{pick(ui, "End on a cliffhanger: ", "अगली कक्षा के लिए जिज्ञासा: ")}</strong>{g.cliffhanger}</p>
          <ResearchBehind ids={g.research_ids} ui={ui} />
        </div>
      );
    }
    case "simple_explanation":
      return kit.simple_explanation ? (
        <p className="text-lg leading-relaxed">
          {kit.simple_explanation.text}
          <Cites ids={kit.simple_explanation.source_ids} index={index} />
        </p>
      ) : null;
    case "detailed_explanation":
      return (
        <ol className="flex flex-col gap-3">
          {kit.detailed_explanation?.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-tint text-sm font-bold text-brand">{i + 1}</span>
              <span>
                {s.text}
                <Cites ids={s.source_ids} index={index} />
              </span>
            </li>
          ))}
        </ol>
      );
    case "numerical": {
      const n = kit.numerical;
      if (!n) return null;
      return (
        <div className="flex flex-col gap-4">
          {n.given.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {n.given.map((g, i) => (
                <li key={i} className="rounded-pill bg-brand-tint px-3 py-1 text-sm text-brand">{g}</li>
              ))}
            </ul>
          )}
          <p className="rounded-xl bg-surface px-4 py-3 font-mono text-sm">{n.formula}</p>
          <ol className="list-decimal space-y-2 pl-5">{n.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          <p className="rounded-xl border-2 border-brand px-4 py-3 font-semibold text-ink">
            {n.answer}
            <Cites ids={n.source_ids} index={index} />
          </p>
        </div>
      );
    }
    case "examples":
      return (
        <div className="grid gap-3 md:grid-cols-2">
          {kit.examples?.map((e, i) => (
            <Card key={i}>
              <h4 className="font-bold">{e.title}</h4>
              <p className="mt-1">{e.body}<Cites ids={e.source_ids} index={index} /></p>
              <p className="mt-2 text-sm text-muted">{e.why_it_fits}</p>
            </Card>
          ))}
        </div>
      );
    case "stories":
      return (
        <div className="flex flex-col gap-3">
          {kit.stories?.map((s, i) => (
            <Card key={i}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold">{s.title}</h4>
                <ExtraBadge ui={ui} />
              </div>
              <p className="mt-2 leading-relaxed">{s.body}</p>
              <p className="mt-2 text-sm text-muted">{s.why_it_fits}</p>
            </Card>
          ))}
        </div>
      );
    case "mnemonics":
      return (
        <div className="flex flex-col gap-3">
          {kit.mnemonics?.map((m, i) => (
            <Card key={i}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-display text-xl font-extrabold text-brand">{m.phrase}</p>
                <ExtraBadge ui={ui} />
              </div>
              <ol className="mt-3 flex flex-wrap gap-2">
                {m.expands_to.map((x, k) => (
                  <li key={k} className="rounded-pill border border-line px-3 py-1 text-sm">{x}</li>
                ))}
              </ol>
              <p className="mt-2 text-sm text-muted">{m.how_to_use}</p>
            </Card>
          ))}
        </div>
      );
    case "terms":
      return (
        <dl className="divide-y divide-line">
          {kit.terms?.map((x, i) => (
            <div key={i} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,14rem)_1fr] sm:gap-4">
              <dt className="font-bold text-ink">
                {x.term}
                {x.english_term && x.english_term !== x.term ? <span className="block text-sm font-normal text-muted">{x.english_term}</span> : null}
              </dt>
              <dd>{x.definition}<Cites ids={x.source_ids} index={index} /></dd>
            </div>
          ))}
        </dl>
      );
    case "misconceptions":
      return (
        <div className="flex flex-col gap-3">
          {kit.misconceptions?.map((m, i) => (
            <div key={i} className="grid gap-2 md:grid-cols-2">
              <div className="rounded-xl border border-danger/30 bg-danger/5 p-3">
                <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-danger">✗ {pick(ui, "Students often think", "भ्रांति")}</span>
                {m.wrong}
                <ResearchNote id={m.research_id} ui={ui} />
              </div>
              <div className="rounded-xl border border-success/30 bg-success/5 p-3">
                <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-success">✓ {pick(ui, "Actually", "सही बात")}</span>
                {m.correct}
                <Cites ids={m.source_ids} index={index} />
              </div>
            </div>
          ))}
        </div>
      );
    case "activity": {
      const a = kit.activity;
      if (!a) return null;
      return (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <h4 className="font-display text-lg font-bold">{a.title}</h4>
            <span className="rounded-pill bg-brand-tint px-3 py-0.5 text-sm font-semibold text-brand">{a.minutes} {pick(ui, "min", "मिनट")}</span>
          </div>
          {a.materials.length > 0 && (
            <ul className="flex flex-wrap gap-2">{a.materials.map((m, i) => <li key={i} className="rounded-pill border border-line px-3 py-1 text-sm">{m}</li>)}</ul>
          )}
          <ol className="list-decimal space-y-2 pl-5">{a.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          <p className="rounded-xl border border-warning/40 bg-warning/5 px-4 py-3 text-sm"><strong>{pick(ui, "Safety: ", "सुरक्षा: ")}</strong>{a.safety}</p>
          <p className="text-sm"><strong>{pick(ui, "Check question: ", "जाँच प्रश्न: ")}</strong>{a.check_question}</p>
        </div>
      );
    }
    case "exam": {
      const e = kit.exam;
      if (!e) return null;
      const marks = [...new Set(e.questions.map((q) => q.marks))].sort((a, b) => a - b);
      return (
        <div className="flex flex-col gap-5">
          {marks.map((m) => (
            <div key={m}>
              <h4 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{m} {pick(ui, m === 1 ? "mark" : "marks", "अंक")}</h4>
              <ol className="list-decimal space-y-3 pl-5">
                {e.questions.filter((q) => q.marks === m).map((q, i) => (
                  <li key={i}>
                    {q.question}
                    {(q.level || q.format) && (
                      <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                        {q.level && <span className="chip chip-green py-0.5" title={pick(ui, "Bloom's level", "ब्लूम स्तर")}>{lbl(BLOOM_LABELS[q.level], ui)}</span>}
                        {q.format && <span className="chip py-0.5">{lbl(FORMAT_LABELS[q.format], ui)}</span>}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ))}
          <Card>
            <h4 className="font-bold">{pick(ui, "Model answer outline", "आदर्श उत्तर की रूपरेखा")}</h4>
            <p className="mt-1 text-muted">{e.model_answer.question}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{e.model_answer.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
          </Card>
          <BloomSpread levels={e.questions.map((q) => q.level).filter(Boolean)} ui={ui} />
          <p className="text-xs text-muted">{pick(ui, "Practice questions written for this kit — not from real board papers.", "अभ्यास प्रश्न — वास्तविक बोर्ड प्रश्नपत्रों से नहीं।")}</p>
        </div>
      );
    }
    case "lesson_plan": {
      const p = kit.lesson_plan;
      if (!p) return null;
      return (
        <div className="flex flex-col gap-4">
          <div>
            <h4 className="mb-1 text-sm font-bold uppercase tracking-wide text-muted">{pick(ui, "Objectives", "उद्देश्य")}</h4>
            <ul className="list-disc space-y-1 pl-5">{p.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
          </div>
          {p.prior_knowledge && (
            <Card>
              <h4 className="font-bold">{pick(ui, "Start from what they know", "पूर्व ज्ञान से जोड़ें")}</h4>
              <p className="mt-1">{p.prior_knowledge}</p>
            </Card>
          )}
          <ol className="relative flex flex-col gap-3 border-l-2 border-line pl-5">
            {p.phases.map((ph, i) => (
              <li key={i}>
                <span className="absolute -left-[9px] mt-1.5 h-4 w-4 rounded-full border-2 border-brand bg-surface" aria-hidden />
                <p className="font-bold">{ph.title} <span className="font-normal text-muted">· {ph.minutes} {pick(ui, "min", "मिनट")}</span></p>
                <p>{ph.teacher_does}</p>
              </li>
            ))}
          </ol>
          {p.exit_ticket && (
            <p className="rounded-xl border border-brand/30 bg-brand-tint px-4 py-3"><strong>{pick(ui, "Exit ticket: ", "निकास प्रश्न: ")}</strong>{p.exit_ticket}</p>
          )}
          <p className="text-sm text-muted">{pick(ui, "Total", "कुल")}: {p.minutes} {pick(ui, "min", "मिनट")}</p>
        </div>
      );
    }
    case "summary":
    case "links": {
      const items = section === "summary" ? kit.summary : kit.links;
      return <ul className="list-disc space-y-2 pl-5">{items?.map((s, i) => <li key={i}>{s.text}<Cites ids={s.source_ids} index={index} /></li>)}</ul>;
    }
    case "diagram": {
      const d = kit.diagram;
      if (!d) return null;
      return (
        <div className="flex flex-col gap-3">
          <h4 className="font-display text-lg font-bold">{d.name}<Cites ids={d.source_ids} index={index} /></h4>
          <ul className="flex flex-wrap gap-2">{d.labels.map((l, i) => <li key={i} className="rounded-pill bg-brand-tint px-3 py-1 text-sm text-brand">{l}</li>)}</ul>
          <ol className="list-decimal space-y-2 pl-5">{d.drawing_steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </div>
      );
    }
  }
}

/** Plain text of a section, for the copy button. */
export function sectionText(kit: Kit, section: Section): string {
  const k = kit;
  switch (section) {
    case "engagement":
      return k.engagement
        ? [
            ...(k.engagement.distraction_points ?? []).map((d) => `~Minute ${d.at_minute} — ${d.moment}. Why: ${d.why} Signs: ${d.warning_signs} Prevent: ${d.prevent} If it happens: ${d.if_it_happens}`),
            `Hook: ${k.engagement.hook.text}`,
            `Why it matters: ${k.engagement.why_it_matters.join(" ")}`,
            ...k.engagement.teacher_talk.map((l) => `“${l.text}”`),
            ...k.engagement.attention_resets.map((r) => `Minute ${r.at_minute} (${r.kind.replace(/_/g, " ")}): ${r.prompt}`),
            `Cliffhanger: ${k.engagement.cliffhanger}`,
            ...(k.engagement.research_ids ?? []).map(findingById).filter(Boolean).map((f) => `Research: ${f!.finding} (${REFERENCES[f!.ref].short})`),
          ].join("\n")
        : "";
    case "simple_explanation":
      return k.simple_explanation?.text ?? "";
    case "detailed_explanation":
      return (k.detailed_explanation ?? []).map((s, i) => `${i + 1}. ${s.text}`).join("\n");
    case "numerical":
      return k.numerical ? [...k.numerical.given, k.numerical.formula, ...k.numerical.steps.map((s, i) => `${i + 1}. ${s}`), k.numerical.answer].join("\n") : "";
    case "examples":
      return (k.examples ?? []).map((e) => `${e.title}: ${e.body}`).join("\n\n");
    case "stories":
      return (k.stories ?? []).map((s) => `${s.title}\n${s.body}`).join("\n\n");
    case "mnemonics":
      return (k.mnemonics ?? []).map((m) => `${m.phrase}\n→ ${m.expands_to.join(", ")}`).join("\n\n");
    case "terms":
      return (k.terms ?? []).map((x) => `${x.term}${x.english_term && x.english_term !== x.term ? ` (${x.english_term})` : ""}: ${x.definition}`).join("\n");
    case "misconceptions":
      return (k.misconceptions ?? []).map((m) => `✗ ${m.wrong}\n✓ ${m.correct}`).join("\n\n");
    case "activity":
      return k.activity ? [`${k.activity.title} (${k.activity.minutes} min)`, ...k.activity.steps.map((s, i) => `${i + 1}. ${s}`), `Safety: ${k.activity.safety}`, `Check: ${k.activity.check_question}`].join("\n") : "";
    case "exam":
      return k.exam ? k.exam.questions.map((q) => `[${q.marks}${q.level ? ` · ${q.level}` : ""}] ${q.question}`).join("\n") : "";
    case "lesson_plan":
      return k.lesson_plan
        ? [
            ...k.lesson_plan.objectives.map((o) => `• ${o}`),
            k.lesson_plan.prior_knowledge ? `Prior knowledge: ${k.lesson_plan.prior_knowledge}` : "",
            ...k.lesson_plan.phases.map((p) => `${p.minutes} min — ${p.title}: ${p.teacher_does}`),
            k.lesson_plan.exit_ticket ? `Exit ticket: ${k.lesson_plan.exit_ticket}` : "",
          ]
            .filter(Boolean)
            .join("\n")
        : "";
    case "summary":
      return (k.summary ?? []).map((s) => `• ${s.text}`).join("\n");
    case "links":
      return (k.links ?? []).map((s) => `• ${s.text}`).join("\n");
    case "diagram":
      return k.diagram ? [k.diagram.name, k.diagram.labels.join(", "), ...k.diagram.drawing_steps].join("\n") : "";
  }
}

function hasSection(kit: Kit | undefined, s: Section): boolean {
  const v = kit?.[s];
  return Array.isArray(v) ? v.length > 0 : Boolean(v);
}

export function WarningList({ warnings }: { warnings: Warning[] }) {
  if (!warnings.length) return null;
  return (
    <div className="flex flex-col gap-2" role="status">
      {warnings.map((w, i) => (
        <details key={i} className="rounded-xl border border-warning/40 bg-warning/5 px-4 py-2 text-sm">
          <summary className="cursor-pointer font-semibold text-ink">⚠ {w.message}</summary>
          {w.details?.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{w.details.slice(0, 6).map((d, k) => <li key={k}>{d}</li>)}</ul> : null}
        </details>
      ))}
    </div>
  );
}

/** First page number of a source ("6–7" → 6), or null. */
export function firstPage(pages: string | undefined): number | null {
  const m = pages?.match(/\d+/);
  return m ? Number(m[0]) : null;
}

/**
 * Links to the exact page a source cites: the official NCERT chapter PDF opened at that page (#page=N, which
 * browser PDF viewers honour; page numbers are positions in the chapter PDF), and the same page in our reader.
 * Built from the page numbers, so kits saved before these links existed get them too.
 */
export function sourceLinks(s: SourceRef): { pdf: string | null; reader: string | null; page: number | null } {
  const page = firstPage(s.pages);
  const base = s.source_url ? s.source_url.split("#")[0] : null;
  const isChapterPdf = Boolean(base?.endsWith(".pdf"));
  return {
    page,
    pdf: base ? (isChapterPdf && page ? `${base}#page=${page}` : base) : null,
    reader: s.chapter != null ? `/syllabus/${s.book_code}/${s.chapter}${page ? `#page-${page}` : ""}` : null,
  };
}

function SourceLinks({ source, ui }: { source: SourceRef; ui: UiLang }) {
  const { pdf, reader, page } = sourceLinks(source);
  return (
    <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
      {pdf && (
        <a href={pdf} target="_blank" rel="noreferrer" className="text-brand underline underline-offset-2 hover:decoration-2">
          {page ? (publisherOf(source.book_code) === "CBSE" ? pick(ui, `Open CBSE PDF at page ${page} ↗`, `CBSE PDF, पृष्ठ ${page} खोलें ↗`) : pick(ui, `Open NCERT PDF at page ${page} ↗`, `NCERT PDF, पृष्ठ ${page} खोलें ↗`)) : "ncert.nic.in ↗"}
        </a>
      )}
      {reader && !isEmbedded() && (
        <a href={reader} className="text-brand underline underline-offset-2 hover:decoration-2">
          {pick(ui, "Read it here", "यहीं पढ़ें")}
        </a>
      )}
    </span>
  );
}

export function SourceList({ sources, ui }: { sources: SourceRef[]; ui: UiLang }) {
  return (
    <section aria-labelledby="sources-heading" className="rounded-card border border-card-border bg-card p-5 shadow-card">
      <h3 id="sources-heading" className="font-display text-base font-bold">{t("sources", ui)}</h3>
      <ol className="mt-3 flex flex-col gap-2">
        {sources.map((s, i) => (
          <li key={s.id} id={`source-${i + 1}`} className="flex gap-3 text-sm scroll-mt-24 target:rounded-lg target:bg-brand-tint">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-xs font-bold text-brand">{i + 1}</span>
            <span className="min-w-0">
              <span className="font-semibold text-ink">Class {s.class} · {s.subject}{s.book_title && s.book_title !== s.subject ? ` · ${s.book_title}` : ""}</span>
              <span className="block text-muted">
                {s.chapter != null ? `${t("chapter", ui)} ${printedChapter(s.book_code, s.chapter)}: ` : ""}
                {s.chapter_title}
                {s.pages ? ` · ${t("pages", ui)} ${s.pages}` : ""}
                {s.quality !== "ok" ? " · OCR" : ""}
              </span>
              <SourceLinks source={s} ui={ui} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function KitView({ res, ui, query }: { res: KitResponse; ui: UiLang; query?: string }) {
  const langs = (["en", "hi", "ta"] as const).filter((l) => res.kits[l]);
  const first = res.kits[langs[0]];
  const sections = ORDER.filter((s) => langs.some((l) => hasSection(res.kits[l], s)));
  const [active, setActive] = useState<Section>(sections[0] ?? "simple_explanation");
  const [copied, setCopied] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = useMemo(() => new Map(res.sources.map((s, i) => [s.id, i + 1])), [res.sources]);
  const gradeNote = langs.map((l) => res.kits[l]?.grade_note).find((g) => g?.trim());

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = sections.indexOf(active);
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? sections.length - 1 : null;
    if (next == null) return;
    e.preventDefault();
    const n = (next + sections.length) % sections.length;
    setActive(sections[n]);
    tabRefs.current[n]?.focus();
  };

  const copy = async () => {
    const text = langs.map((l) => sectionText(res.kits[l]!, active)).filter(Boolean).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };

  return (
    <article className="flex flex-col gap-4" aria-label={first?.topic}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-extrabold sm:text-3xl" lang={langs[0]}>
            {langs.map((l) => res.kits[l]?.topic).join(" · ")}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {res.sources[0] ? `Class ${res.sources[0].class} · ${res.sources[0].subject} · ${res.sources[0].chapter_title}` : null}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button type="button" onClick={copy} className="rounded-pill border border-line bg-card px-4 py-2 text-sm font-semibold hover:border-brand">
            {copied ? t("copied", ui) : t("copy", ui)}
          </button>
          <button type="button" onClick={() => window.print()} className="rounded-pill border border-line bg-card px-4 py-2 text-sm font-semibold hover:border-brand">
            {t("print", ui)}
          </button>
        </div>
      </header>

      {gradeNote && <p className="rounded-xl border border-brand/30 bg-brand-tint px-4 py-3 text-sm text-ink">{gradeNote}</p>}
      <Outcomes res={res} langs={langs} ui={ui} />
      <WarningList warnings={res.warnings} />

      <div role="tablist" aria-label="Kit sections" onKeyDown={onKey} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 print:hidden">
        {sections.map((s, i) => (
          <button
            key={s}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            role="tab"
            id={`tab-${s}`}
            aria-selected={active === s}
            aria-controls={`panel-${s}`}
            tabIndex={active === s ? 0 : -1}
            onClick={() => setActive(s)}
            className={`shrink-0 rounded-pill px-4 py-2 text-sm font-semibold transition-colors ${active === s ? "bg-brand text-on-brand" : "bg-card text-ink hover:bg-brand-tint"}`}
          >
            {lbl(SECTION_LABELS[s], ui)}
          </button>
        ))}
      </div>

      {/* Screen: the active section. Print: every section. */}
      {sections.map((s) => (
        <div
          key={s}
          role="tabpanel"
          id={`panel-${s}`}
          aria-labelledby={`tab-${s}`}
          className={`${active === s ? "block" : "hidden"} rounded-card border border-card-border bg-card p-5 shadow-card print:block print:break-inside-avoid sm:p-6`}
        >
          <h3 className="sr-only print:not-sr-only print:mb-3 print:font-display print:text-lg print:font-bold">{lbl(SECTION_LABELS[s], ui)}</h3>
          <div className={`grid gap-6 ${langs.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {langs.map((l) =>
              hasSection(res.kits[l], s) ? (
                <div key={l} lang={l} className="min-w-0">
                  {langs.length > 1 && <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">{LANG_NAMES[l]}</p>}
                  <SectionBody kit={res.kits[l]!} section={s} index={index} ui={uiFor(l)} query={query ?? (res as { query?: string }).query} />
                </div>
              ) : null,
            )}
          </div>
        </div>
      ))}

      <SourceList sources={res.sources} ui={ui} />
      <p className="text-xs text-muted">
        {t("review", ui)} · {t("modelNote", ui)}: {res.meta.model} · {(res.meta.ms / 1000).toFixed(1)} s
      </p>
    </article>
  );
}
