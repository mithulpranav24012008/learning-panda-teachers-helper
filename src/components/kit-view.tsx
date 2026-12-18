"use client";

import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Kit } from "@/agent/schema";
import type { KitResponse, SourceRef, Warning } from "@/agent/types";
import { SECTION_LABELS, t, type UiLang } from "./i18n";

const ORDER = [
  "simple_explanation",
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
function Cites({ ids, index }: { ids?: string[]; index: Map<string, number> }) {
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

/** Renders one section of one kit. */
function SectionBody({ kit, section, index, ui }: { kit: Kit; section: Section; index: Map<string, number>; ui: UiLang }) {
  switch (section) {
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
                <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-danger">✗ {ui === "hi" ? "भ्रांति" : "Students often think"}</span>
                {m.wrong}
              </div>
              <div className="rounded-xl border border-success/30 bg-success/5 p-3">
                <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-success">✓ {ui === "hi" ? "सही बात" : "Actually"}</span>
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
            <span className="rounded-pill bg-brand-tint px-3 py-0.5 text-sm font-semibold text-brand">{a.minutes} {ui === "hi" ? "मिनट" : "min"}</span>
          </div>
          {a.materials.length > 0 && (
            <ul className="flex flex-wrap gap-2">{a.materials.map((m, i) => <li key={i} className="rounded-pill border border-line px-3 py-1 text-sm">{m}</li>)}</ul>
          )}
          <ol className="list-decimal space-y-2 pl-5">{a.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          <p className="rounded-xl border border-warning/40 bg-warning/5 px-4 py-3 text-sm"><strong>{ui === "hi" ? "सुरक्षा: " : "Safety: "}</strong>{a.safety}</p>
          <p className="text-sm"><strong>{ui === "hi" ? "जाँच प्रश्न: " : "Check question: "}</strong>{a.check_question}</p>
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
              <h4 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{m} {ui === "hi" ? "अंक" : m === 1 ? "mark" : "marks"}</h4>
              <ol className="list-decimal space-y-2 pl-5">{e.questions.filter((q) => q.marks === m).map((q, i) => <li key={i}>{q.question}</li>)}</ol>
            </div>
          ))}
          <Card>
            <h4 className="font-bold">{ui === "hi" ? "आदर्श उत्तर की रूपरेखा" : "Model answer outline"}</h4>
            <p className="mt-1 text-muted">{e.model_answer.question}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{e.model_answer.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
          </Card>
          <p className="text-xs text-muted">{ui === "hi" ? "अभ्यास प्रश्न — वास्तविक बोर्ड प्रश्नपत्रों से नहीं।" : "Practice questions written for this kit — not from real board papers."}</p>
        </div>
      );
    }
    case "lesson_plan": {
      const p = kit.lesson_plan;
      if (!p) return null;
      return (
        <div className="flex flex-col gap-4">
          <ul className="list-disc space-y-1 pl-5">{p.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul>
          <ol className="relative flex flex-col gap-3 border-l-2 border-line pl-5">
            {p.phases.map((ph, i) => (
              <li key={i}>
                <span className="absolute -left-[9px] mt-1.5 h-4 w-4 rounded-full border-2 border-brand bg-surface" aria-hidden />
                <p className="font-bold">{ph.title} <span className="font-normal text-muted">· {ph.minutes} {ui === "hi" ? "मिनट" : "min"}</span></p>
                <p>{ph.teacher_does}</p>
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted">{ui === "hi" ? "कुल" : "Total"}: {p.minutes} {ui === "hi" ? "मिनट" : "min"}</p>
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
      return k.exam ? k.exam.questions.map((q) => `[${q.marks}] ${q.question}`).join("\n") : "";
    case "lesson_plan":
      return k.lesson_plan ? k.lesson_plan.phases.map((p) => `${p.minutes} min — ${p.title}: ${p.teacher_does}`).join("\n") : "";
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

function WarningList({ warnings }: { warnings: Warning[] }) {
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

function SourceList({ sources, ui }: { sources: SourceRef[]; ui: UiLang }) {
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
                {s.chapter != null ? `${t("chapter", ui)} ${s.chapter}: ` : ""}
                {s.chapter_title}
                {s.pages ? ` · ${t("pages", ui)} ${s.pages}` : ""}
                {s.quality !== "ok" ? " · OCR" : ""}
              </span>
              {s.source_url && (
                <a href={s.source_url} target="_blank" rel="noreferrer" className="text-brand underline underline-offset-2 hover:decoration-2">
                  ncert.nic.in ↗
                </a>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function KitView({ res, ui }: { res: KitResponse; ui: UiLang }) {
  const langs = (["en", "hi"] as const).filter((l) => res.kits[l]);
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
            {SECTION_LABELS[s][ui]}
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
          <h3 className="sr-only print:not-sr-only print:mb-3 print:font-display print:text-lg print:font-bold">{SECTION_LABELS[s][ui]}</h3>
          <div className={`grid gap-6 ${langs.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {langs.map((l) =>
              hasSection(res.kits[l], s) ? (
                <div key={l} lang={l} className="min-w-0">
                  {langs.length > 1 && <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">{l === "hi" ? "हिन्दी" : "English"}</p>}
                  <SectionBody kit={res.kits[l]!} section={s} index={index} ui={l} />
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
