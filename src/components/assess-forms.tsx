"use client";

import { pick } from "@/lib/ui-text";
import { LANG_NAMES } from "@/lib/lang";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { HomeworkResponse, TestResponse } from "@/agent/assess";
import { apiFetch } from "@/lib/client/api";
import type { ChapterGroup } from "@/lib/profile";
import { ChapterPicker } from "./chapter-picker";
import { HomeworkView, TestView } from "./assess-view";
import { paperBlueprint, type PaperFormat } from "@/agent/assess-schema";
import { usePageLang } from "./ui-lang";

type Status<T> = { state: "idle" } | { state: "loading" } | { state: "done"; res: T } | { state: "message"; text: string; tone: "error" | "info" };

/** Only chapters that are still chosen and have topics ticked. */
function chosenTopics(topics: Record<string, string[]>, chapters: string[]) {
  return Object.fromEntries(Object.entries(topics).filter(([k, t]) => chapters.includes(k) && t.length));
}

const pill = (on: boolean) => `rounded-pill border px-4 py-2 text-sm font-semibold ${on ? "border-brand bg-brand-tint text-brand" : "border-line bg-card hover:border-brand"}`;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold text-ink">{label}</legend>
      <div className="mt-2 flex flex-wrap items-center gap-2">{children}</div>
    </fieldset>
  );
}

async function post<T>(url: string, body: unknown, language: string, kind: string): Promise<Status<T>> {
  try {
    const r = await apiFetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(180_000) });
    const data = await r.json().catch(() => null);
    if (!r.ok) return { state: "message", tone: "error", text: data?.message ?? (pick(language, "Something went wrong. Please try again.", "कुछ गड़बड़ हुई। फिर से कोशिश करें।")) };
    if (data?.kind === kind) return { state: "done", res: data as T };
    return { state: "message", tone: "info", text: data?.message ?? (pick(language, "Nothing could be made for these chapters.", "इन अध्यायों के लिए नहीं बन सका।")) };
  } catch {
    return { state: "message", tone: "error", text: pick(language, "The request took too long. Please try again.", "अनुरोध में बहुत समय लगा। फिर से कोशिश करें।") };
  }
}

function Result<T>({ status, wait, render }: { status: Status<T>; wait: string; render: (res: T) => ReactNode }) {
  if (status.state === "loading") return <div role="status" className="rounded-card border border-card-border bg-card p-6 text-muted shadow-card">{wait}</div>;
  if (status.state === "message")
    return (
      <p role="alert" className={`rounded-card border p-5 ${status.tone === "error" ? "border-danger/40 bg-danger/5 text-danger" : "border-line bg-card"}`}>
        {status.text}
      </p>
    );
  if (status.state === "done") return <>{render(status.res)}</>;
  return null;
}

function NoSubjects({ lang }: { lang: string }) {
  return (
    <p className="rounded-card border border-card-border bg-card p-6 shadow-card">
      {pick(lang, "Add your classes and subjects in", "यहाँ अध्याय चुनने के लिए अपनी कक्षाएँ और विषय")} <a href="/settings" className="text-brand underline">{pick(lang, "Settings", "सेटिंग्स")}</a> {pick(lang, "to pick chapters here.", "में जोड़ें।")}
    </p>
  );
}

/** − n + control for small whole numbers. */
function Stepper({ value, min, max, onChange, label, compact = false }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string; compact?: boolean }) {
  const btn = `flex shrink-0 items-center justify-center rounded-full border border-line bg-card font-bold leading-none hover:border-brand disabled:opacity-40 ${compact ? "h-7 w-7 text-base" : "h-9 w-9 text-lg"}`;
  return (
    <span className={`flex items-center ${compact ? "justify-center gap-1" : "gap-2"}`} role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label}: −1`}>
        −
      </button>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Math.round(Number(e.target.value) || 0))))}
        className={`rounded-pill border border-line bg-surface text-center font-semibold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${compact ? "w-10 px-1 py-1" : "w-16 px-2 py-1.5"}`}
        aria-label={label}
      />
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label}: +1`}>
        +
      </button>
    </span>
  );
}

/** Homework generator: chapters (and topics), number of questions, how many easy and challenging, review questions, language. */
export function HomeworkGenerator({ groups, defaultLanguage }: { groups: ChapterGroup[]; defaultLanguage: "en" | "hi" | "ta" }) {
  const [chapters, setChapters] = useState<string[]>([]);
  const [topics, setTopics] = useState<Record<string, string[]>>({});
  const [count, setCount] = useState(6);
  const [easy, setEasy] = useState(3);
  const [challenging, setChallenging] = useState(1);
  const medium = count - easy - challenging;
  const [review, setReview] = useState(true);
  const [language, setLanguage] = useState<"en" | "hi" | "ta">(defaultLanguage);
  const page = usePageLang();
  const chooseLanguage = (l: "en" | "hi" | "ta") => {
    setLanguage(l);
    page?.setLang(l === "ta" ? "ta" : "en");
  };
  const [status, setStatus] = useState<Status<HomeworkResponse>>({ state: "idle" });
  const L = (en: string, h: string, ta?: string) => pick(language, en, h, ta);
  if (!groups.length) return <NoSubjects lang={language} />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!chapters.length || status.state === "loading") return;
    setStatus({ state: "loading" });
    setStatus(await post<HomeworkResponse>("/api/homework", { chapters, questions: count, easy, challenging, include_review: review, topics: chosenTopics(topics, chapters), language }, language, "homework"));
  };

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} aria-label={L("Make homework", "गृहकार्य बनाइए")} className="flex flex-col gap-5 rounded-card border border-card-border bg-card p-5 shadow-card sm:p-6 print:hidden">
        <Field label={L("Chapters", "अध्याय")}>
          <div className="w-full">
            <ChapterPicker groups={groups} value={chapters} onChange={setChapters} topics={topics} onTopicsChange={setTopics} max={4} lang={language} />
          </div>
        </Field>
        <Field label={L("Number of questions", "प्रश्नों की संख्या")}>
          <Stepper
            value={count}
            min={2}
            max={20}
            label={L("Number of questions", "प्रश्नों की संख्या")}
            onChange={(n) => {
              setCount(n);
              // Keep the split inside the new total: trim challenging first, then easy.
              const c = Math.min(challenging, n);
              setChallenging(c);
              setEasy(Math.min(easy, n - c));
            }}
          />
        </Field>
        <div className="flex flex-wrap gap-6">
          <Field label={L("Easy", "आसान")}>
            <Stepper value={easy} min={0} max={count - challenging} label={L("Easy questions", "आसान प्रश्न")} onChange={setEasy} />
          </Field>
          <Field label={L("Challenging", "कठिन")}>
            <Stepper value={challenging} min={0} max={count - easy} label={L("Challenging questions", "कठिन प्रश्न")} onChange={setChallenging} />
          </Field>
          <Field label={L("Medium (the rest)", "मध्यम (बाकी)")}>
            <span className="rounded-pill border border-line bg-surface px-4 py-2 text-sm font-semibold" aria-live="polite">
              {medium}
            </span>
          </Field>
        </div>
        <div className="flex flex-wrap gap-6">
          <Field label={L("Language", "भाषा")}>
            {(["en", "hi", "ta"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={language === l} onClick={() => chooseLanguage(l)} className={pill(language === l)}>
                {LANG_NAMES[l]}
              </button>
            ))}
          </Field>
          <label className="flex items-center gap-2 self-end text-sm">
            <input type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} className="accent-[var(--brand)]" />
            {L("Add 1–2 review questions from earlier ideas", "पहले के विचारों से 1–2 दोहराव प्रश्न जोड़ें")}
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!chapters.length || status.state === "loading"} className="btn-primary rounded-pill px-7 py-3 font-bold disabled:opacity-50">
            {status.state === "loading" ? L("Making homework…", "गृहकार्य बन रहा है…") : L("Make homework", "गृहकार्य बनाइए")}
          </button>
          <p className="text-sm text-muted">{L("Recall questions from easy to challenging, one real-life question and an answer key checked against the book.", "आसान से कठिन तक याद से उत्तर वाले प्रश्न, दैनिक जीवन का एक प्रश्न और पुस्तक से जाँची गई उत्तर कुंजी।")}</p>
        </div>
      </form>
      <Result status={status} wait={L("Reading the chapters and writing the homework, then checking every answer against the book… about 10–30 seconds.", "अध्याय पढ़कर गृहकार्य लिखा जा रहा है, फिर हर उत्तर पुस्तक से जाँचा जा रहा है… लगभग 10–30 सेकंड।")} render={(res) => <HomeworkView key={res.meta.ms} res={res} />} />
    </div>
  );
}

const FORMATS = [
  ["mcq", "Multiple choice", "बहुविकल्पी"],
  ["assertion_reason", "Assertion–reason", "अभिकथन–कारण"],
  ["short_answer", "Short answer", "लघु उत्तर"],
  ["long_answer", "Long answer", "दीर्घ उत्तर"],
  ["case_based", "Case-based", "केस आधारित"],
] as const;
type Format = (typeof FORMATS)[number][0];
type Row = { on: boolean; count: number; marks: number; easy: number; challenging: number };

const DEFAULT_MARKS: Record<Format, number> = { mcq: 1, assertion_reason: 1, short_answer: 2, long_answer: 5, case_based: 4 };

/** A starting split for n questions: about 40% easy, 20% challenging, the rest medium. */
function defaultSplit(n: number) {
  const challenging = n >= 3 ? Math.max(1, Math.round(n * 0.2)) : 0;
  const easy = Math.min(n - challenging, Math.round(n * 0.4));
  return { easy, challenging };
}

/** Fill the table with a CBSE-style mix for a total (the kinds that are ticked, or all of them). */
function rowsFor(total: number, current?: Record<Format, Row>): Record<Format, Row> {
  const on = current ? FORMATS.map((f) => f[0]).filter((f) => current[f].on) : [];
  const plan = paperBlueprint(total, (on.length ? on : FORMATS.map((f) => f[0])) as PaperFormat[]);
  const rows = Object.fromEntries(FORMATS.map(([f]) => [f, { on: false, count: 1, marks: DEFAULT_MARKS[f], easy: 1, challenging: 0 }])) as Record<Format, Row>;
  for (const r of plan) {
    const prev = rows[r.format as Format];
    // Two short-answer rows (2 and 3 marks) collapse into one: keep the larger group's marks.
    const count = prev.on ? prev.count + r.count : r.count;
    rows[r.format as Format] = { on: true, count, marks: prev.on && prev.count > r.count ? prev.marks : r.marks, ...defaultSplit(count) };
  }
  return rows;
}

/** The numbered topics (and subtopics) of each chosen chapter, fetched once per chapter. */
function useChapterTopics(chapters: string[]): Record<string, { id: string; title: string }[]> {
  const [lists, setLists] = useState<Record<string, { id: string; title: string }[]>>({});
  const asked = useRef(new Set<string>());
  useEffect(() => {
    for (const k of chapters) {
      if (asked.current.has(k)) continue;
      asked.current.add(k);
      apiFetch(`/api/chapter-topics?chapter=${encodeURIComponent(k)}`)
        .then((r) => (r.ok ? r.json() : { topics: [] }))
        .then((d: { topics?: { id: string; title: string }[] }) => setLists((l) => ({ ...l, [k]: d.topics ?? [] })))
        .catch(() => setLists((l) => ({ ...l, [k]: [] })));
    }
  }, [chapters]);
  return lists;
}

/** One row of the "questions by topic" table: a topic or subtopic (empty = the whole chapter) and how many of each kind. */
type TopicRow = { chapter: string; topic: string; counts: Partial<Record<Format, number>> };

/**
 * Questions by topic: rows are topics or subtopics of the chosen chapters, columns the kinds that are on;
 * each cell is how many of that kind to set on that topic. What is not assigned comes from any chosen topic.
 */
function TopicPlan({
  groups,
  chapters,
  picked,
  kinds,
  rows,
  onChange,
  language,
}: {
  groups: ChapterGroup[];
  chapters: string[];
  picked: Record<string, string[]>;
  kinds: { f: Format; name: string; count: number }[];
  rows: TopicRow[];
  onChange: (rows: TopicRow[]) => void;
  language: string;
}) {
  const L = (en: string, h: string) => pick(language, en, h);
  const lists = useChapterTopics(chapters);
  const titleOf = (k: string) => groups.flatMap((g) => g.chapters).find((c) => c.key === k)?.title ?? k;
  const labelOf = (r: { chapter: string; topic: string }) => {
    if (!r.topic) return `${titleOf(r.chapter)} · ${L("whole chapter", "पूरा अध्याय")}`;
    const t = lists[r.chapter]?.find((x) => x.id === r.topic);
    return t ? `${t.id} ${t.title}` : r.topic;
  };
  const used = new Set(rows.map((r) => `${r.chapter}|${r.topic}`));
  // Topics offered: the ones picked in the chapter list (with their subtopics), or every topic of the chapter.
  const offered = (k: string) => {
    const all = lists[k] ?? [];
    const only = picked[k] ?? [];
    return only.length ? all.filter((t) => only.some((id) => t.id === id || t.id.startsWith(`${id}.`))) : all;
  };
  const assigned = (f: Format, except = -1) => rows.reduce((n, r, i) => n + (i === except ? 0 : (r.counts[f] ?? 0)), 0);
  const setCount = (i: number, f: Format, n: number) => onChange(rows.map((r, j) => (j === i ? { ...r, counts: { ...r.counts, [f]: n } } : r)));
  const th = "px-1 py-2 text-center text-xs font-bold uppercase tracking-wide text-muted";

  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold text-ink">{L("Questions by topic (optional)", "विषय के अनुसार प्रश्न (वैकल्पिक)")}</legend>
      <p className="mt-1 text-xs text-muted">
        {L(
          "Pick a topic or subtopic and say how many questions of each kind come from it. Questions you don't assign come from any chosen topic.",
          "कोई विषय या उप-विषय चुनें और बताएँ कि उससे हर प्रकार के कितने प्रश्न आएँ। जो प्रश्न किसी विषय को नहीं दिए, वे किसी भी चुने गए विषय से आएँगे।",
        )}
      </p>
      {!chapters.length ? (
        <p className="mt-2 text-sm text-muted">{L("Choose chapters first.", "पहले अध्याय चुनें।")}</p>
      ) : (
        <>
          <label className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">{L("Add a topic", "विषय जोड़ें")}</span>
            <select
              value=""
              onChange={(e) => {
                const [chapter, topic] = e.target.value.split("|");
                if (chapter) onChange([...rows, { chapter, topic: topic ?? "", counts: {} }]);
              }}
              className="max-w-full rounded-pill border border-line bg-surface px-4 py-2"
              aria-label={L("Add a topic", "विषय जोड़ें")}
            >
              <option value="">{L("Choose a topic or subtopic…", "विषय या उप-विषय चुनें…")}</option>
              {chapters.map((k) => (
                <optgroup key={k} label={titleOf(k)}>
                  {!used.has(`${k}|`) && <option value={`${k}|`}>{L("Whole chapter", "पूरा अध्याय")}</option>}
                  {offered(k)
                    .filter((t) => !used.has(`${k}|${t.id}`))
                    .map((t) => (
                      <option key={t.id} value={`${k}|${t.id}`}>
                        {"\u00a0\u00a0".repeat(Math.max(0, t.id.split(".").length - 2))}
                        {t.id} {t.title}
                      </option>
                    ))}
                  {lists[k] === undefined && <option disabled>{L("Loading topics…", "विषय लोड हो रहे हैं…")}</option>}
                </optgroup>
              ))}
            </select>
          </label>
          {rows.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse text-sm" aria-label={L("Questions by topic", "विषय के अनुसार प्रश्न")}>
                <thead>
                  <tr className="border-b border-line">
                    <th className={`${th} text-left`}>{L("Topic", "विषय")}</th>
                    {kinds.map((k) => (
                      <th key={k.f} className={th}>
                        {k.name}
                      </th>
                    ))}
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={`${r.chapter}|${r.topic}`} className="h-14 border-b border-line align-middle">
                      <td className="px-2 font-semibold leading-tight">{labelOf(r)}</td>
                      {kinds.map((k) => (
                        <td key={k.f} className="px-1">
                          <Stepper
                            compact
                            value={r.counts[k.f] ?? 0}
                            min={0}
                            max={Math.max(0, k.count - assigned(k.f, i))}
                            label={`${labelOf(r)}: ${k.name}`}
                            onChange={(n) => setCount(i, k.f, n)}
                          />
                        </td>
                      ))}
                      <td className="px-1 text-center">
                        <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="rounded-full px-2 text-muted hover:text-danger" aria-label={`${L("Remove", "हटाएँ")} ${labelOf(r)}`}>
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="h-10 align-middle text-xs text-muted">
                    <td className="px-2">{L("Left for any topic", "किसी भी विषय से")}</td>
                    {kinds.map((k) => {
                      const left = k.count - assigned(k.f);
                      return (
                        <td key={k.f} className={`px-1 text-center font-semibold tabular-nums ${left < 0 ? "text-danger" : ""}`} data-left={left}>
                          {left}
                        </td>
                      );
                    })}
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}

/** Test generator: chapters (and topics), each kind of question with its count, marks and easy/challenging split, time, language. */
export function TestGenerator({ groups, defaultLanguage }: { groups: ChapterGroup[]; defaultLanguage: "en" | "hi" | "ta" }) {
  const [chapters, setChapters] = useState<string[]>([]);
  const [topics, setTopics] = useState<Record<string, string[]>>({});
  const [rows, setRows] = useState<Record<Format, Row>>(() => rowsFor(20));
  const [topicRows, setTopicRows] = useState<TopicRow[]>([]);
  const [minutes, setMinutes] = useState(40);
  const [language, setLanguage] = useState<"en" | "hi" | "ta">(defaultLanguage);
  const page = usePageLang();
  const chooseLanguage = (l: "en" | "hi" | "ta") => {
    setLanguage(l);
    page?.setLang(l === "ta" ? "ta" : "en");
  };
  const [status, setStatus] = useState<Status<TestResponse>>({ state: "idle" });
  const L = (en: string, h: string, ta?: string) => pick(language, en, h, ta);
  if (!groups.length) return <NoSubjects lang={language} />;

  const chosen = FORMATS.map(([f]) => [f, rows[f]] as const).filter(([, r]) => r.on);
  const total = chosen.reduce((a, [, r]) => a + r.count * r.marks, 0);
  const setRow = (f: Format, patch: Partial<Row>) =>
    setRows((rs) => {
      const r = { ...rs[f], ...patch };
      // Keep the split inside the row's total: trim challenging first, then easy.
      r.challenging = Math.min(r.challenging, r.count);
      r.easy = Math.min(r.easy, r.count - r.challenging);
      return { ...rs, [f]: r };
    });
  // Questions by topic, for the chosen chapters and the kinds that are on.
  const plan = topicRows.filter((r) => chapters.includes(r.chapter));
  const overAssigned = chosen.some(([f, r]) => plan.reduce((n, t) => n + (t.counts[f] ?? 0), 0) > r.count);
  const canSubmit = chapters.length > 0 && chosen.length > 0 && total <= 100 && minutes >= 10 && !overAssigned && status.state !== "loading";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setStatus({ state: "loading" });
    const sections = chosen.map(([format, r]) => {
      const topics = plan.filter((t) => (t.counts[format] ?? 0) > 0).map((t) => ({ chapter: t.chapter, ...(t.topic ? { topic: t.topic } : {}), count: t.counts[format]! }));
      return { format, count: r.count, marks: r.marks, easy: r.easy, challenging: r.challenging, ...(topics.length ? { topics } : {}) };
    });
    setStatus(await post<TestResponse>("/api/test", { chapters, sections, minutes, topics: chosenTopics(topics, chapters), language }, language, "test"));
  };

  const th = "px-1 py-2 text-center text-xs font-bold uppercase tracking-wide text-muted";
  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} aria-label={L("Make a test", "परीक्षा बनाइए")} className="flex flex-col gap-5 rounded-card border border-card-border bg-card p-5 shadow-card sm:p-6 print:hidden">
        <Field label={L("Chapters", "अध्याय")}>
          <div className="w-full">
            <ChapterPicker groups={groups} value={chapters} onChange={setChapters} topics={topics} onTopicsChange={setTopics} max={6} lang={language} />
          </div>
        </Field>

        {/* min-w-0: a fieldset is never narrower than its content by default, which stops the table scrolling on phones. */}
        <fieldset className="min-w-0">
          <legend className="text-sm font-semibold text-ink">{L("Kinds of question (CBSE pattern)", "प्रश्नों के प्रकार (CBSE पैटर्न)")}</legend>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">{L("Quick fill:", "जल्दी भरें:")}</span>
            {[10, 20, 25, 40, 80].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setRows((rs) => rowsFor(m, rs));
                  setMinutes(m <= 10 ? 20 : m <= 25 ? 45 : m <= 40 ? 90 : 180);
                }}
                className={pill(false)}
              >
                {m} {L("marks", "अंक")}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted sm:hidden">{L("Swipe the table sideways to see every column.", "सभी कॉलम देखने के लिए तालिका को बगल में खिसकाएँ।")}</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[47rem] table-fixed border-collapse text-sm">
              <colgroup>
                <col className="w-[10.5rem]" />
                <col />
                <col />
                <col />
                <col className="w-[5rem]" />
                <col />
                <col className="w-[5.5rem]" />
              </colgroup>
              <thead>
                <tr className="border-b border-line">
                  <th className={`${th} text-left`}>{L("Kind", "प्रकार")}</th>
                  <th className={th}>{L("Questions", "प्रश्न")}</th>
                  <th className={th}>{L("Marks each", "प्रति प्रश्न अंक")}</th>
                  <th className={th}>{L("Easy", "आसान")}</th>
                  <th className={th}>{L("Medium", "मध्यम")}</th>
                  <th className={th}>{L("Challenging", "कठिन")}</th>
                  <th className={`${th} text-right`}>{L("Marks", "अंक")}</th>
                </tr>
              </thead>
              <tbody>
                {FORMATS.map(([f, en, h]) => {
                  const r = rows[f];
                  const name = pick(language, en, h);
                  return (
                    <tr key={f} className={`h-14 border-b border-line align-middle ${r.on ? "" : "text-muted"}`}>
                      <td className="px-2">
                        <label className="flex items-center gap-2 whitespace-nowrap font-semibold leading-tight">
                          <input type="checkbox" checked={r.on} onChange={(e) => setRow(f, { on: e.target.checked })} className="shrink-0 accent-[var(--brand)]" />
                          {name}
                        </label>
                      </td>
                      {r.on ? (
                        <>
                          <td className="px-1">
                            <Stepper compact value={r.count} min={1} max={30} label={`${name}: ${L("questions", "प्रश्न")}`} onChange={(n) => setRow(f, { count: n })} />
                          </td>
                          <td className="px-1">
                            <Stepper compact value={r.marks} min={1} max={10} label={`${name}: ${L("marks each", "प्रति प्रश्न अंक")}`} onChange={(n) => setRow(f, { marks: n })} />
                          </td>
                          <td className="px-1">
                            <Stepper compact value={r.easy} min={0} max={r.count - r.challenging} label={`${name}: ${L("easy", "आसान")}`} onChange={(n) => setRow(f, { easy: n })} />
                          </td>
                          <td className="px-1 text-center" aria-label={`${name}: ${L("medium", "मध्यम")}`}>
                            <span className="inline-block w-10 rounded-pill bg-brand-tint py-1 text-center font-semibold tabular-nums text-brand">{r.count - r.easy - r.challenging}</span>
                          </td>
                          <td className="px-1">
                            <Stepper compact value={r.challenging} min={0} max={r.count - r.easy} label={`${name}: ${L("challenging", "कठिन")}`} onChange={(n) => setRow(f, { challenging: n })} />
                          </td>
                          <td className="px-2 text-right font-semibold tabular-nums">{r.count * r.marks}</td>
                        </>
                      ) : (
                        <td colSpan={6} className="px-2 text-center text-xs">{L("Not in this paper", "इस प्रश्नपत्र में नहीं")}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="h-12 align-middle">
                  <td className="px-2 font-bold">{L("Total", "कुल")}</td>
                  <td className="px-1 text-center font-semibold tabular-nums">
                    {chosen.reduce((a, [, r]) => a + r.count, 0)} {L("questions", "प्रश्न")}
                  </td>
                  <td colSpan={4} />
                  <td className={`whitespace-nowrap px-2 text-right font-display text-lg font-bold tabular-nums ${total > 100 ? "text-danger" : "text-brand"}`} aria-live="polite" data-total-marks={total}>
                    {total} {L("marks", "अंक")}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {total > 100 && <p className="mt-1 text-sm text-danger">{L("Keep the paper at 100 marks or less.", "प्रश्नपत्र 100 अंक या उससे कम रखें।")}</p>}
        </fieldset>

        <TopicPlan
          groups={groups}
          chapters={chapters}
          picked={topics}
          kinds={chosen.map(([f, r]) => ({ f, name: pick(language, FORMATS.find((x) => x[0] === f)![1], FORMATS.find((x) => x[0] === f)![2]), count: r.count }))}
          rows={plan}
          onChange={setTopicRows}
          language={language}
        />
        {overAssigned && <p className="-mt-3 text-sm text-danger">{L("More questions are assigned to topics than that kind has. Lower a topic's count or raise the kind's.", "किसी प्रकार के प्रश्नों से अधिक प्रश्न विषयों को दिए गए हैं। विषय की संख्या घटाएँ या उस प्रकार की बढ़ाएँ।")}</p>}

        <div className="flex flex-wrap gap-6">
          <Field label={L("Time", "समय")}>
            <label className="flex items-center gap-2 text-sm">
              <input type="number" min={10} max={180} value={minutes} onChange={(e) => setMinutes(Math.round(Number(e.target.value) || 0))} className="w-20 rounded-pill border border-line bg-surface px-3 py-2 text-center" aria-label={L("Test time in minutes", "परीक्षा का समय (मिनट)")} />
              {L("minutes", "मिनट")}
            </label>
          </Field>
          <Field label={L("Language", "भाषा")}>
            {(["en", "hi", "ta"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={language === l} onClick={() => chooseLanguage(l)} className={pill(language === l)}>
                {LANG_NAMES[l]}
              </button>
            ))}
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!canSubmit} className="btn-primary rounded-pill px-7 py-3 font-bold disabled:opacity-50">
            {status.state === "loading" ? L("Making the test…", "परीक्षा बन रही है…") : L("Make the test", "परीक्षा बनाइए")}
          </button>
          <p className="text-sm text-muted">{L("Exactly the questions, marks and difficulty you set; answer key and marking scheme checked against the book; blueprint by chapter, difficulty and thinking level.", "आपके तय किए प्रश्न, अंक और कठिनाई; उत्तर कुंजी और अंक योजना पुस्तक से जाँची गई; अध्याय, कठिनाई और चिंतन स्तर के अनुसार ब्लूप्रिंट।")}</p>
        </div>
      </form>
      <Result status={status} wait={L("Reading the chapters, writing the paper and checking every answer against the book… about 10–40 seconds.", "अध्याय पढ़कर प्रश्नपत्र लिखा जा रहा है और हर उत्तर पुस्तक से जाँचा जा रहा है… लगभग 10–40 सेकंड।")} render={(res) => <TestView key={res.meta.ms} res={res} />} />
    </div>
  );
}
