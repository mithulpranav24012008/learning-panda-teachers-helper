"use client";

import { pick } from "@/lib/ui-text";
import { apiFetch, postToParent } from "@/lib/client/api";
import { useState, type FormEvent } from "react";
import type { PlanResponse } from "@/agent/planner";
import { PlanView } from "./plan-view";
import type { HomeworkResponse } from "@/agent/assess";
import type { TopicOption } from "@/lib/profile";
import { editionMedium } from "@/lib/syllabus/editions";
import { Stepper } from "./assess-forms";
import { HomeworkView } from "./assess-view";

/** Quick picks; any other length (10–180 minutes) is typed in the box next to them. */
const DURATIONS = [30, 45, 60];
const MAX_TOPICS = 5;

type Status =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "done"; res: PlanResponse }
  | { state: "message"; text: string; tone: "error" | "info" };

/** Class planner: how long the class is and today's topics → a full interactive session plan. */
export function Planner({
  defaults,
  topicOptions = [],
}: {
  /** Chapters and numbered topics of the teacher's subjects, offered in the topic boxes (typing still works). */
  topicOptions?: TopicOption[];
  /** From the teacher's profile: their first class, subject (if one) and language, and their subjects per class. */
  defaults?: { cls: 10 | 12; subject: string; language: "en" | "hi" | "ta" | "both"; mySubjects: Record<"10" | "12", string[]> };
}) {
  // Classes and subjects come from Settings (or the first sign-in); the planner searches only those subjects.
  const mine = defaults?.mySubjects;
  const myClasses = ([10, 12] as const).filter((c) => (mine?.[String(c) as "10" | "12"]?.length ?? 0) > 0);
  const classes: (10 | 12)[] = myClasses.length ? [...myClasses] : [10, 12];
  const [cls, setCls] = useState<10 | 12>(defaults?.cls && classes.includes(defaults.cls) ? defaults.cls : classes[0]);
  const mySubjects = mine?.[String(cls) as "10" | "12"] ?? [];
  const [minutes, setMinutes] = useState(40);
  const [topics, setTopics] = useState<string[]>([""]);
  // Topic suggestions for the chosen class; a box whose text matches one is tied to that chapter/topic.
  const options = topicOptions.filter((o) => o.cls === cls);
  // Matching ignores case, spacing and the apostrophe style ("Ohm's law" = "Ohm’s Law").
  const norm = (x: string) => x.toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, " ").trim();
  const matchOf = (text: string) => options.find((o) => norm(o.value) === norm(text));
  // Homework for the planned topics.
  const [hwCount, setHwCount] = useState(6);
  const [hwEasy, setHwEasy] = useState(2);
  const [hwHard, setHwHard] = useState(1);
  const [homework, setHomework] = useState<{ state: "idle" } | { state: "loading" } | { state: "done"; res: HomeworkResponse } | { state: "message"; text: string }>({ state: "idle" });
  // The language comes from Settings (or sign-in); there is no picker here.
  const language: "en" | "hi" | "ta" = defaults?.language === "hi" || defaults?.language === "ta" ? defaults.language : "en";
  const [resources, setResources] = useState<"board" | "everyday" | "lab">("board");
  const [resourcesNote, setResourcesNote] = useState("");
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const L = (en: string, h: string, ta?: string) => pick(language, en, h, ta);

  const filled = topics.map((t) => t.trim()).filter(Boolean);
  const canSubmit = filled.length > 0 && minutes >= 10 && minutes <= 180 && status.state !== "loading";

  const setTopic = (i: number, v: string) => setTopics((ts) => ts.map((t, j) => (j === i ? v : t)));
  const addTopic = () => setTopics((ts) => (ts.length < MAX_TOPICS ? [...ts, ""] : ts));
  const removeTopic = (i: number) => setTopics((ts) => (ts.length > 1 ? ts.filter((_, j) => j !== i) : [""]));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setStatus({ state: "loading" });
    setHomework({ state: "idle" });
    try {
      const r = await apiFetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ topics: filled, minutes, cls, language, resources, ...(mySubjects.length ? { subjects: mySubjects } : {}), ...(resourcesNote.trim() ? { resources_note: resourcesNote.trim() } : {}) }),
        signal: AbortSignal.timeout(150_000),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok) return setStatus({ state: "message", tone: "error", text: data?.message ?? L("Something went wrong. Please try again.", "कुछ गड़बड़ हुई। फिर से कोशिश करें।") });
      if (data?.kind === "plan") {
        const plan = data as PlanResponse & { history_id?: string };
        postToParent({ type: "ptc:plan", history_id: plan.history_id, title: plan.plan.title, minutes: plan.meta.minutes, topics: plan.meta.topics });
        return setStatus({ state: "done", res: plan });
      }
      setStatus({ state: "message", tone: "info", text: data?.message ?? L("No plan could be made for these topics.", "इन विषयों के लिए योजना नहीं बन सकी।") });
    } catch {
      setStatus({ state: "message", tone: "error", text: L("The request took too long. Please try again.", "अनुरोध में बहुत समय लगा। फिर से कोशिश करें।") });
    }
  };

  /**
   * Homework on what the plan covers: the chapters and topics picked from the list, or else the chapters the
   * plan's facts came from (in the edition of the teacher's language), at most 4.
   */
  const makeHomework = async (plan: PlanResponse) => {
    const picked = plan.meta.topics.map((t) => matchOf(t)).filter((o): o is TopicOption => Boolean(o));
    const want = editionMedium(language);
    const fromSources = [...new Set(plan.sources.filter((s) => s.chapter != null && s.medium === want).map((s) => `${s.book_code}:${s.chapter}`))];
    const fallback = [...new Set(plan.sources.filter((s) => s.chapter != null).map((s) => `${s.book_code}:${s.chapter}`))];
    const chapters = [...new Set([...picked.map((o) => o.chapter), ...(picked.length ? [] : fromSources.length ? fromSources : fallback)])].slice(0, 4);
    if (!chapters.length) return setHomework({ state: "message", text: L("No chapters to set homework from.", "गृहकार्य के लिए कोई अध्याय नहीं मिला।") });
    const topicsByChapter: Record<string, string[]> = {};
    for (const o of picked) if (o.topic && chapters.includes(o.chapter)) (topicsByChapter[o.chapter] ??= []).push(o.topic);
    setHomework({ state: "loading" });
    try {
      const r = await apiFetch("/api/homework", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chapters, questions: hwCount, easy: hwEasy, challenging: hwHard, include_review: false, topics: topicsByChapter, language }),
        signal: AbortSignal.timeout(180_000),
      });
      const data = await r.json().catch(() => null);
      if (r.ok && data?.kind === "homework") return setHomework({ state: "done", res: data as HomeworkResponse });
      setHomework({ state: "message", text: data?.message ?? L("Something went wrong. Please try again.", "कुछ गड़बड़ हुई। फिर से कोशिश करें।") });
    } catch {
      setHomework({ state: "message", text: L("The request took too long. Please try again.", "अनुरोध में बहुत समय लगा। फिर से कोशिश करें।") });
    }
  };

  const pill = (active: boolean) => `rounded-pill border px-4 py-2 text-sm font-semibold ${active ? "border-brand bg-brand-tint text-brand" : "border-line bg-card hover:border-brand"}`;

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} className="rounded-card border border-card-border bg-card p-5 shadow-card sm:p-6 print:hidden" aria-label={L("Plan a class", "कक्षा की योजना")}>
        <div className="grid gap-5 md:grid-cols-2">
          {/* Only a teacher with both classes in Settings chooses one here; with one class nothing is shown. */}
          {classes.length > 1 && (
            <fieldset>
              <legend className="text-sm font-semibold text-ink">{L("Class", "कक्षा")}</legend>
              <div className="mt-2 flex gap-2" role="radiogroup">
                {classes.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={cls === c} onClick={() => setCls(c)} className={pill(cls === c)}>
                    {c}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset>
            <legend className="text-sm font-semibold text-ink">{L("How long is the class?", "कक्षा कितनी देर की है?")}</legend>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {DURATIONS.map((d) => (
                <button key={d} type="button" aria-pressed={minutes === d} onClick={() => setMinutes(d)} className={pill(minutes === d)}>
                  {d} {L("min", "मिनट")}
                </button>
              ))}
              <label className="flex items-center gap-2 text-sm">
                <span className="sr-only">{L("Minutes", "मिनट")}</span>
                <input
                  type="number"
                  min={10}
                  max={180}
                  value={minutes}
                  onChange={(e) => setMinutes(Math.round(Number(e.target.value) || 0))}
                  className="w-20 rounded-pill border border-line bg-surface px-3 py-2 text-center"
                  aria-label={L("Class length in minutes", "कक्षा की अवधि (मिनट)")}
                />
                {L("min", "मिनट")}
              </label>
            </div>
            {(minutes < 10 || minutes > 180) && <p className="mt-1 text-sm text-danger">{L("Choose between 10 and 180 minutes.", "10 से 180 मिनट के बीच चुनें।")}</p>}
          </fieldset>
        </div>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-ink">{L("What do you have in class?", "कक्षा में आपके पास क्या है?")}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3" role="radiogroup">
            {(
              [
                ["board", L("Only the blackboard", "केवल श्यामपट्ट"), L("Chalk and board. The plan uses no objects: board drawings, acting it out, predictions.", "चॉक और श्यामपट्ट। योजना में कोई वस्तु नहीं: चित्र, अभिनय, अनुमान।")],
                ["everyday", L("Everyday things", "रोज़ की चीज़ें"), L("Paper, water, coins, a torch… no lab equipment.", "कागज़, पानी, सिक्के, टॉर्च… प्रयोगशाला उपकरण नहीं।")],
                ["lab", L("Lab equipment", "प्रयोगशाला उपकरण"), L("Apparatus for the NCERT activities.", "NCERT गतिविधियों के उपकरण।")],
              ] as const
            ).map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={resources === value}
                onClick={() => setResources(value)}
                className={`rounded-2xl border p-3 text-left ${resources === value ? "border-brand bg-brand-tint" : "border-line bg-card hover:border-brand"}`}
              >
                <span className={`block text-sm font-bold ${resources === value ? "text-brand" : "text-ink"}`}>{label}</span>
                <span className="mt-0.5 block text-xs text-muted">{hint}</span>
              </button>
            ))}
          </div>
          <label className="mt-2 flex flex-col gap-1 text-sm">
            <span className="text-muted">{L("Anything else you have? (optional)", "और कुछ है? (वैकल्पिक)")}</span>
            <input
              value={resourcesNote}
              onChange={(e) => setResourcesNote(e.target.value)}
              maxLength={120}
              placeholder={L("e.g. a torch and two cells", "जैसे: एक टॉर्च और दो सेल")}
              className="rounded-pill border border-line bg-surface px-4 py-2.5"
            />
          </label>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-ink">{L("Topics you will teach today, in order", "आज पढ़ाए जाने वाले विषय, क्रम से")}</legend>
          <ol className="mt-2 flex flex-col gap-2">
            {topics.map((t, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-tint text-xs font-bold text-brand">{i + 1}</span>
                <input
                  value={t}
                  onChange={(e) => setTopic(i, e.target.value)}
                  list="plan-topic-options"
                  autoComplete="off"
                  maxLength={120}
                  placeholder={i === 0 ? L("e.g. Ohm's law", "जैसे: ओम का नियम") : L("e.g. Resistors in series", "जैसे: श्रेणीक्रम में प्रतिरोधक")}
                  aria-label={L(`Topic ${i + 1}`, `विषय ${i + 1}`)}
                  className="min-w-0 flex-1 rounded-pill border border-line bg-surface px-4 py-2.5"
                />
                {topics.length > 1 && (
                  <button type="button" onClick={() => removeTopic(i)} aria-label={L(`Remove topic ${i + 1}`, `विषय ${i + 1} हटाएँ`)} className="rounded-full px-3 py-2 text-muted hover:text-danger">
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ol>
          <datalist id="plan-topic-options">
            {options.map((o) => (
              <option key={`${o.chapter}|${o.topic ?? ""}`} value={o.value} label={o.hint} />
            ))}
          </datalist>
          {options.length > 0 && (
            <p className="mt-2 text-xs text-muted">{L("Type a topic, or pick one of your chapters or topics from the list.", "विषय लिखें, या सूची से अपना कोई अध्याय या विषय चुनें।")}</p>
          )}
          {topics.length < MAX_TOPICS && (
            <button type="button" onClick={addTopic} className="mt-2 rounded-pill border border-dashed border-line px-4 py-2 text-sm font-semibold hover:border-brand">
              + {L("Add another topic", "एक और विषय जोड़ें")}
            </button>
          )}
        </fieldset>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!canSubmit} className="btn-primary rounded-pill px-7 py-3 font-bold disabled:opacity-50">
            {status.state === "loading" ? L("Planning your class…", "आपकी कक्षा की योजना बन रही है…") : L("Plan my class", "मेरी कक्षा की योजना बनाइए")}
          </button>
          <p className="text-sm text-muted">
            {L("Every part keeps students doing something, with hooks, checks and where attention may slip.", "हर भाग में विद्यार्थी कुछ करते हैं: जिज्ञासा, जाँच, और कहाँ ध्यान भटक सकता है।")}
          </p>
        </div>
      </form>

      {status.state === "loading" && (
        <div role="status" className="rounded-card border border-card-border bg-card p-6 text-muted shadow-card">
          {L(
            "Finding the NCERT pages for each topic, picking research on attention, planning every minute and checking the facts… this takes about 20–40 seconds.",
            "हर विषय के NCERT पृष्ठ ढूँढे जा रहे हैं, ध्यान पर शोध चुना जा रहा है, हर मिनट की योजना बन रही है और तथ्य जाँचे जा रहे हैं… इसमें लगभग 20–40 सेकंड लगते हैं।",
          )}
        </div>
      )}
      {status.state === "message" && (
        <p role="alert" className={`rounded-card border p-5 ${status.tone === "error" ? "border-danger/40 bg-danger/5 text-danger" : "border-line bg-card"}`}>
          {status.text}
        </p>
      )}
      {status.state === "done" && <PlanView key={status.res.meta.ms} res={status.res} />}
      {status.state === "done" && (
        <section aria-label={L("Homework for this lesson", "इस पाठ का गृहकार्य")} className="flex flex-col gap-4 rounded-card border border-card-border bg-card p-5 shadow-card sm:p-6 print:hidden">
          <div>
            <h2 className="font-display text-xl font-extrabold">{L("Homework for this lesson", "इस पाठ का गृहकार्य")}</h2>
            <p className="mt-1 text-sm text-muted">
              {L("Questions on the topics this plan covers", "इस योजना के विषयों पर प्रश्न")}: <span className="font-semibold text-ink">{status.res.meta.topics.join(", ")}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-6">
            <div className="flex flex-col gap-1 text-sm font-semibold">
              <span>{L("Number of questions", "प्रश्नों की संख्या")}</span>
              <Stepper value={hwCount} min={2} max={20} label={L("Homework questions", "गृहकार्य प्रश्न")} onChange={(n) => (setHwCount(n), setHwEasy((e) => Math.min(e, n - Math.min(hwHard, n))), setHwHard((h) => Math.min(h, n)))} />
            </div>
            <div className="flex flex-col gap-1 text-sm font-semibold">
              <span>{L("Easy", "आसान")}</span>
              <Stepper value={hwEasy} min={0} max={hwCount - hwHard} label={L("Easy homework questions", "आसान गृहकार्य प्रश्न")} onChange={setHwEasy} />
            </div>
            <div className="flex flex-col gap-1 text-sm font-semibold">
              <span>{L("Challenging", "कठिन")}</span>
              <Stepper value={hwHard} min={0} max={hwCount - hwEasy} label={L("Challenging homework questions", "कठिन गृहकार्य प्रश्न")} onChange={setHwHard} />
            </div>
            <button type="button" onClick={() => makeHomework(status.res)} disabled={homework.state === "loading"} className="btn-primary rounded-pill px-6 py-3 font-bold disabled:opacity-50">
              {homework.state === "loading" ? L("Making homework…", "गृहकार्य बन रहा है…") : L("Make homework", "गृहकार्य बनाइए")}
            </button>
          </div>
          {homework.state === "message" && (
            <p role="alert" className="text-sm text-danger">
              {homework.text}
            </p>
          )}
        </section>
      )}
      {status.state === "done" && homework.state === "done" && <HomeworkView key={homework.res.meta.ms} res={homework.res} />}
    </div>
  );
}
