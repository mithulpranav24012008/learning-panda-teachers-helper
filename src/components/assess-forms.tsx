"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import type { HomeworkResponse, TestResponse } from "@/agent/assess";
import { apiFetch } from "@/lib/client/api";
import type { ChapterGroup } from "@/lib/profile";
import { ChapterPicker } from "./chapter-picker";
import { HomeworkView, TestView } from "./assess-view";

type Status<T> = { state: "idle" } | { state: "loading" } | { state: "done"; res: T } | { state: "message"; text: string; tone: "error" | "info" };

/** Only chapters that are still chosen and have topics ticked. */
function chosenTopics(topics: Record<string, string[]>, chapters: string[]) {
  return Object.fromEntries(Object.entries(topics).filter(([k, t]) => chapters.includes(k) && t.length));
}

const pill = (on: boolean) => `rounded-pill border px-4 py-2 text-sm font-semibold ${on ? "border-brand bg-brand-tint text-brand" : "border-line bg-card hover:border-brand"}`;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink">{label}</legend>
      <div className="mt-2 flex flex-wrap items-center gap-2">{children}</div>
    </fieldset>
  );
}

async function post<T>(url: string, body: unknown, hi: boolean, kind: string): Promise<Status<T>> {
  try {
    const r = await apiFetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(180_000) });
    const data = await r.json().catch(() => null);
    if (!r.ok) return { state: "message", tone: "error", text: data?.message ?? (hi ? "कुछ गड़बड़ हुई। फिर से कोशिश करें।" : "Something went wrong. Please try again.") };
    if (data?.kind === kind) return { state: "done", res: data as T };
    return { state: "message", tone: "info", text: data?.message ?? (hi ? "इन अध्यायों के लिए नहीं बन सका।" : "Nothing could be made for these chapters.") };
  } catch {
    return { state: "message", tone: "error", text: hi ? "अनुरोध में बहुत समय लगा। फिर से कोशिश करें।" : "The request took too long. Please try again." };
  }
}

function Result<T>({ status, hi, wait, render }: { status: Status<T>; hi: boolean; wait: string; render: (res: T) => ReactNode }) {
  if (status.state === "loading") return <div role="status" className="rounded-card border border-card-border bg-card p-6 text-muted shadow-card">{wait}</div>;
  if (status.state === "message")
    return (
      <p role="alert" className={`rounded-card border p-5 ${status.tone === "error" ? "border-danger/40 bg-danger/5 text-danger" : "border-line bg-card"}`}>
        {status.text}
      </p>
    );
  if (status.state === "done") return <>{render(status.res)}</>;
  void hi;
  return null;
}

function NoSubjects() {
  return (
    <p className="rounded-card border border-card-border bg-card p-6 shadow-card">
      Add your classes and subjects in <a href="/settings" className="text-brand underline">Settings</a> to pick chapters here.
    </p>
  );
}

/** − n + control for small whole numbers. */
function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  const btn = "flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card text-lg font-bold hover:border-brand disabled:opacity-40";
  return (
    <span className="flex items-center gap-2" role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label}: −1`}>
        −
      </button>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Math.round(Number(e.target.value) || 0))))}
        className="w-16 rounded-pill border border-line bg-surface px-2 py-1.5 text-center font-semibold"
        aria-label={label}
      />
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label}: +1`}>
        +
      </button>
    </span>
  );
}

/** Homework generator: chapters (and topics), number of questions, how many easy and challenging, review questions, language. */
export function HomeworkGenerator({ groups, defaultLanguage }: { groups: ChapterGroup[]; defaultLanguage: "en" | "hi" }) {
  const [chapters, setChapters] = useState<string[]>([]);
  const [topics, setTopics] = useState<Record<string, string[]>>({});
  const [count, setCount] = useState(6);
  const [easy, setEasy] = useState(3);
  const [challenging, setChallenging] = useState(1);
  const medium = count - easy - challenging;
  const [review, setReview] = useState(true);
  const [language, setLanguage] = useState<"en" | "hi">(defaultLanguage);
  const [status, setStatus] = useState<Status<HomeworkResponse>>({ state: "idle" });
  const hi = language === "hi";
  const L = (en: string, h: string) => (hi ? h : en);
  if (!groups.length) return <NoSubjects />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!chapters.length || status.state === "loading") return;
    setStatus({ state: "loading" });
    setStatus(await post<HomeworkResponse>("/api/homework", { chapters, questions: count, easy, challenging, include_review: review, topics: chosenTopics(topics, chapters), language }, hi, "homework"));
  };

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} aria-label={L("Make homework", "गृहकार्य बनाइए")} className="flex flex-col gap-5 rounded-card border border-card-border bg-card p-5 shadow-card sm:p-6 print:hidden">
        <Field label={L("Chapters", "अध्याय")}>
          <div className="w-full">
            <ChapterPicker groups={groups} value={chapters} onChange={setChapters} topics={topics} onTopicsChange={setTopics} max={4} hi={hi} />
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
            {(["en", "hi"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={language === l} onClick={() => setLanguage(l)} className={pill(language === l)}>
                {l === "en" ? "English" : "हिन्दी"}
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
      <Result status={status} hi={hi} wait={L("Reading the chapters and writing the homework, then checking every answer against the book… about 10–30 seconds.", "अध्याय पढ़कर गृहकार्य लिखा जा रहा है, फिर हर उत्तर पुस्तक से जाँचा जा रहा है… लगभग 10–30 सेकंड।")} render={(res) => <HomeworkView key={res.meta.ms} res={res} />} />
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

/** Test generator: chapters, total marks, duration, question formats, difficulty, language. */
export function TestGenerator({ groups, defaultLanguage }: { groups: ChapterGroup[]; defaultLanguage: "en" | "hi" }) {
  const [chapters, setChapters] = useState<string[]>([]);
  const [topics, setTopics] = useState<Record<string, string[]>>({});
  const [marks, setMarks] = useState(20);
  const [minutes, setMinutes] = useState(40);
  const [formats, setFormats] = useState<Format[]>(FORMATS.map((f) => f[0]));
  const [difficulty, setDifficulty] = useState<"easy" | "mixed" | "challenging">("mixed");
  const [language, setLanguage] = useState<"en" | "hi">(defaultLanguage);
  const [status, setStatus] = useState<Status<TestResponse>>({ state: "idle" });
  const hi = language === "hi";
  const L = (en: string, h: string) => (hi ? h : en);
  if (!groups.length) return <NoSubjects />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!chapters.length || !formats.length || status.state === "loading") return;
    setStatus({ state: "loading" });
    setStatus(await post<TestResponse>("/api/test", { chapters, total_marks: marks, minutes, formats, difficulty, topics: chosenTopics(topics, chapters), language }, hi, "test"));
  };

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} aria-label={L("Make a test", "परीक्षा बनाइए")} className="flex flex-col gap-5 rounded-card border border-card-border bg-card p-5 shadow-card sm:p-6 print:hidden">
        <Field label={L("Chapters", "अध्याय")}>
          <div className="w-full">
            <ChapterPicker groups={groups} value={chapters} onChange={setChapters} topics={topics} onTopicsChange={setTopics} max={6} hi={hi} />
          </div>
        </Field>
        <Field label={L("Total marks", "पूर्णांक")}>
          {[
            [10, 20],
            [20, 40],
            [25, 45],
            [40, 90],
            [80, 180],
          ].map(([m, t]) => (
            <button
              key={m}
              type="button"
              aria-pressed={marks === m}
              onClick={() => {
                setMarks(m);
                setMinutes(t);
              }}
              className={pill(marks === m)}
            >
              {m} {L("marks", "अंक")}
            </button>
          ))}
        </Field>
        <Field label={L("Time", "समय")}>
          <label className="flex items-center gap-2 text-sm">
            <input type="number" min={10} max={180} value={minutes} onChange={(e) => setMinutes(Math.round(Number(e.target.value) || 0))} className="w-20 rounded-pill border border-line bg-surface px-3 py-2 text-center" aria-label={L("Test time in minutes", "परीक्षा का समय (मिनट)")} />
            {L("minutes", "मिनट")}
          </label>
        </Field>
        <Field label={L("Kinds of question (CBSE pattern)", "प्रश्नों के प्रकार (CBSE पैटर्न)")}>
          {FORMATS.map(([v, en, h]) => (
            <button key={v} type="button" aria-pressed={formats.includes(v)} onClick={() => setFormats((fs) => (fs.includes(v) ? fs.filter((x) => x !== v) : [...fs, v]))} className={pill(formats.includes(v))}>
              {hi ? h : en}
            </button>
          ))}
        </Field>
        <div className="flex flex-wrap gap-6">
          <Field label={L("Difficulty", "कठिनाई")}>
            {(
              [
                ["easy", L("Easy", "आसान")],
                ["mixed", L("Mixed", "मिश्रित")],
                ["challenging", L("Challenging", "कठिन")],
              ] as const
            ).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={difficulty === v} onClick={() => setDifficulty(v)} className={pill(difficulty === v)}>
                {label}
              </button>
            ))}
          </Field>
          <Field label={L("Language", "भाषा")}>
            {(["en", "hi"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={language === l} onClick={() => setLanguage(l)} className={pill(language === l)}>
                {l === "en" ? "English" : "हिन्दी"}
              </button>
            ))}
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!chapters.length || !formats.length || minutes < 10 || status.state === "loading"} className="btn-primary rounded-pill px-7 py-3 font-bold disabled:opacity-50">
            {status.state === "loading" ? L("Making the test…", "परीक्षा बन रही है…") : L("Make the test", "परीक्षा बनाइए")}
          </button>
          <p className="text-sm text-muted">{L("Marks always add up; answer key and marking scheme checked against the book; blueprint by chapter and thinking level.", "अंक हमेशा पूरे जुड़ते हैं; उत्तर कुंजी और अंक योजना पुस्तक से जाँची गई; अध्याय और चिंतन स्तर के अनुसार ब्लूप्रिंट।")}</p>
        </div>
      </form>
      <Result status={status} hi={hi} wait={L("Reading the chapters, writing the paper and checking every answer against the book… about 10–40 seconds.", "अध्याय पढ़कर प्रश्नपत्र लिखा जा रहा है और हर उत्तर पुस्तक से जाँचा जा रहा है… लगभग 10–40 सेकंड।")} render={(res) => <TestView key={res.meta.ms} res={res} />} />
    </div>
  );
}
