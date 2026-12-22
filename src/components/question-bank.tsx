"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/client/api";
import { pick } from "@/lib/ui-text";
import { chapterPdfUrl } from "@/lib/syllabus/pdf";
import type { ChapterGroup } from "@/lib/profile";
import type { BookQuestion, Solution } from "@/lib/questions/store";
import { MathText } from "./assess-view";

type Item = BookQuestion & { solution: Solution | null };
type Lang = "en" | "hi" | "ta";

const chip = (on: boolean) => `rounded-pill border px-4 py-2 text-sm font-semibold ${on ? "border-brand bg-brand-tint text-brand" : "border-line bg-card hover:border-brand"}`;

/** Book questions: search the exercises and worked examples of the teacher's chapters; solve with checks. */
export function QuestionBank({ groups, language, initial }: { groups: ChapterGroup[]; language: Lang; initial: { total: number; items: Item[] } }) {
  const L = (en: string, hi: string) => pick(language, en, hi);
  const [q, setQ] = useState("");
  const [chapter, setChapter] = useState("");
  const [kind, setKind] = useState<"" | "exercise" | "example">("");
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const first = useRef(true);

  const load = async (offset = 0) => {
    setLoading(true);
    const sp = new URLSearchParams({ q, chapter, kind, offset: String(offset) });
    const r = await apiFetch(`/api/questions?${sp}`);
    const d = (await r.json().catch(() => null)) as { total: number; items: Item[] } | null;
    setLoading(false);
    if (!d) return;
    setData((prev) => (offset ? { total: d.total, items: [...prev.items, ...d.items] } : d));
  };

  // Search as the teacher types (after a short pause), and when a filter changes.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => void load(0), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, chapter, kind]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-card border border-card-border bg-card p-5 shadow-card">
        <label htmlFor="question-search" className="text-sm font-semibold">
          {L("Search the book questions", "पुस्तक के प्रश्न खोजें")}
        </label>
        <input
          id="question-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={L("e.g. resistors in parallel, quadratic zeroes, Exercise 2.2", "जैसे समांतर क्रम में प्रतिरोधक, द्विघात बहुपद")}
          className="rounded-pill border border-line bg-surface px-5 py-3 text-base"
        />
        <div className="flex flex-wrap items-center gap-2">
          <select value={chapter} onChange={(e) => setChapter(e.target.value)} aria-label={L("Chapter", "अध्याय")} className="max-w-full rounded-pill border border-line bg-surface px-4 py-2 text-sm">
            <option value="">{L("All my chapters", "मेरे सभी अध्याय")}</option>
            {groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.chapters.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {(
            [
              ["", L("All", "सभी")],
              ["exercise", L("Exercises", "अभ्यास")],
              ["example", L("Worked examples", "उदाहरण")],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={chip(kind === k)}>
              {label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted" aria-live="polite" data-total={data.total}>
          {loading ? L("Searching…", "खोज रहे हैं…") : pick(language, `${data.total} questions`, `${data.total} प्रश्न`)}
        </p>
      </div>

      {data.items.length === 0 && !loading ? (
        <p className="rounded-card border border-card-border bg-card p-6 text-muted shadow-card">{L("No questions match. Try other words or another chapter.", "कोई प्रश्न नहीं मिला। दूसरे शब्द या अध्याय आज़माएँ।")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.items.map((item) => (
            <QuestionCard key={item.id} item={item} language={language} />
          ))}
        </ul>
      )}
      {data.items.length < data.total && (
        <button type="button" onClick={() => load(data.items.length)} disabled={loading} className="self-center rounded-pill border border-line bg-card px-6 py-2.5 font-semibold hover:border-brand disabled:opacity-50">
          {L("Show more", "और दिखाएँ")}
        </button>
      )}
    </div>
  );
}

function QuestionCard({ item, language }: { item: Item; language: Lang }) {
  const L = (en: string, hi: string) => pick(language, en, hi);
  const [solution, setSolution] = useState<Solution | null>(item.solution);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  const pdf = item.page ? chapterPdfUrl(item.book_code, item.chapter, item.page) : chapterPdfUrl(item.book_code, item.chapter);
  const label = item.kind === "example" ? pick(language, `Example ${item.number}`, `उदाहरण ${item.number}`) : `${item.exercise} · ${pick(language, `Q${item.number}`, `प्रश्न ${item.number}`)}`;

  const solve = async () => {
    setState("loading");
    setError("");
    const r = await apiFetch(`/api/questions/${item.id}/solve`, { method: "POST", signal: AbortSignal.timeout(180_000) }).catch(() => null);
    const d = r ? await r.json().catch(() => null) : null;
    if (r?.ok && d?.solution) {
      setSolution(d.solution);
      setState("idle");
    } else {
      setError(d?.message ?? L("The solution could not be made. Please try again.", "हल नहीं बन सका। फिर से कोशिश करें।"));
      setState("error");
    }
  };

  return (
    <li className="rounded-card border border-card-border bg-card p-5 shadow-card" aria-label={label} data-question-id={item.id}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          <span className={`chip py-0.5 ${item.kind === "example" ? "chip-gold" : "chip-green"}`}>{label}</span> {pick(language, `Class ${item.class}`, `कक्षा ${item.class}`)} · {item.subject} ·{" "}
          {item.chapter}. {item.chapter_title}
        </span>
        <a href={pdf} target="_blank" rel="noreferrer" className="text-brand underline underline-offset-2">
          {item.page ? pick(language, `Open page ${item.page} ↗`, `पृष्ठ ${item.page} खोलें ↗`) : L("Open the PDF ↗", "PDF खोलें ↗")}
        </a>
      </div>
      <p className="mt-2 leading-relaxed text-ink" lang={item.medium}>
        <MathText text={item.text} />
      </p>

      {item.kind === "example" && item.book_solution && (
        <details className="mt-3 rounded-xl border border-line bg-surface px-4 py-2">
          <summary className="cursor-pointer text-sm font-semibold">{L("Solution from the book", "पुस्तक का हल")}</summary>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed" lang={item.medium}>
            <MathText text={item.book_solution} />
          </p>
        </details>
      )}

      {solution ? (
        <SolutionView solution={solution} language={language} />
      ) : (
        // Answers are prepared in advance (npm run questions:solve); a question not reached yet can be solved now.
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line px-4 py-3">
          <span className="text-sm text-muted" data-solution-pending>
            {L("The answer is being prepared.", "उत्तर तैयार किया जा रहा है।")}
          </span>
          <button type="button" onClick={solve} disabled={state === "loading"} className="rounded-pill border border-line bg-card px-4 py-1.5 text-sm font-semibold hover:border-brand disabled:opacity-50">
            {state === "loading" ? L("Solving and checking…", "हल और जाँच हो रही है…") : L("Solve it now", "अभी हल करें")}
          </button>
          {state === "loading" && <span className="text-xs text-muted">{L("Reading the page, solving, then checking with a second solution… about 10–30 seconds.", "पृष्ठ पढ़कर हल, फिर दूसरे हल से जाँच… लगभग 10–30 सेकंड।")}</span>}
          {state === "error" && (
            <span role="alert" className="text-sm text-danger">
              {error}
            </span>
          )}
        </div>
      )}
    </li>
  );
}

function SolutionView({ solution, language }: { solution: Solution; language: Lang }) {
  const L = (en: string, hi: string) => pick(language, en, hi);
  const ok = solution.status !== "needs_review";
  return (
    <section className="mt-4 rounded-xl border border-line px-4 py-3" aria-label={L("Step-by-step solution", "चरणबद्ध हल")} lang={solution.language}>
      <p className={`mb-3 rounded-lg px-3 py-2 text-sm ${ok ? "bg-brand-tint text-brand" : "bg-warning/10 text-ink"}`} data-solution-status={solution.status}>
        <strong>{solution.status === "matches_book" ? L("✓ Verified · matches the book", "✓ जाँचा गया · पुस्तक से मेल") : solution.status === "verified" ? L("✓ Verified", "✓ जाँचा गया") : L("⚠ Check before use", "⚠ उपयोग से पहले जाँचें")}</strong>{" "}
        · {solution.check_note}
      </p>
      {solution.steps.map((part, i) => (
        <div key={i} className="mb-3">
          {part.part && <p className="font-semibold">{part.part}</p>}
          <ol className="ml-5 list-decimal space-y-1 text-sm leading-relaxed">
            {part.lines.map((line, j) => (
              <li key={j}>
                <MathText text={line.replace(/^\d+[.)]\s*/, "")} />
              </li>
            ))}
          </ol>
        </div>
      ))}
      <p className="border-t border-line pt-2 text-sm">
        <span className="font-semibold">{L("Answer", "उत्तर")}:</span> <MathText text={solution.final_answer} />
      </p>
    </section>
  );
}
