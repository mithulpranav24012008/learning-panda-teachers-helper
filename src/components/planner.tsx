"use client";

import { pick } from "@/lib/ui-text";
import { apiFetch, postToParent } from "@/lib/client/api";
import { useState, type FormEvent } from "react";
import type { PlanResponse } from "@/agent/planner";
import { PlanView } from "./plan-view";
import type { HomeworkResponse } from "@/agent/assess";
import type { ChapterGroup } from "@/lib/profile";
import { ChapterPicker } from "./chapter-picker";
import { Stepper, chosenTopics, useChapterTopics } from "./assess-forms";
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
  groups = [],
}: {
  /** The chapters of the teacher's subjects (in their language's edition), to tick chapters and topics from. */
  groups?: ChapterGroup[];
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
  // Today's topics are ticked: chapters of the teacher's subjects for this class, and topics inside them.
  const classGroups = groups.filter((g) => g.chapters.length > 0 && (g.chapters[0].key.startsWith("l") ? 12 : 10) === cls);
  const [chapters, setChapters] = useState<string[]>([]);
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const lists = useChapterTopics(chapters);
  const chapterTitle = (k: string) => (classGroups.flatMap((g) => g.chapters).find((c) => c.key === k)?.title ?? k).replace(/^\d+\.\s*/, "");
  // What the plan is for, in order: each ticked topic ("Ohm’s Law (Electricity)"), or a whole ticked chapter.
  const planned = [
    ...new Set(
      chapters.flatMap((k) => {
        const ids = picked[k] ?? [];
        if (!ids.length) return [chapterTitle(k)];
        return ids.map((id) => {
          const t = lists[k]?.find((x) => x.id === id);
          return t ? `${t.title} (${chapterTitle(k)})` : chapterTitle(k);
        });
      }),
    ),
  ];
  const tooMany = planned.length > MAX_TOPICS;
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

  const canSubmit = planned.length > 0 && !tooMany && minutes >= 10 && minutes <= 180 && status.state !== "loading";


  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setStatus({ state: "loading" });
    setHomework({ state: "idle" });
    try {
      const r = await apiFetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ topics: planned, minutes, cls, language, resources, ...(mySubjects.length ? { subjects: mySubjects } : {}), ...(resourcesNote.trim() ? { resources_note: resourcesNote.trim() } : {}) }),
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
  /** Homework on what the plan covers: the ticked chapters (at most 4) and the topics ticked in them. */
  const makeHomework = async () => {
    const hwChapters = chapters.slice(0, 4);
    if (!hwChapters.length) return setHomework({ state: "message", text: L("No chapters to set homework from.", "गृहकार्य के लिए कोई अध्याय नहीं मिला।") });
    const topicsByChapter = chosenTopics(picked, hwChapters) ?? {};
    setHomework({ state: "loading" });
    try {
      const r = await apiFetch("/api/homework", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chapters: hwChapters, questions: hwCount, easy: hwEasy, challenging: hwHard, include_review: false, topics: topicsByChapter, language }),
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
                  <button key={c} type="button" role="radio" aria-checked={cls === c} onClick={() => (setCls(c), setChapters([]), setPicked({}))} className={pill(cls === c)}>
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

        <fieldset className="mt-5 min-w-0">
          <legend className="text-sm font-semibold text-ink">{L("Topics you will teach today", "आज पढ़ाए जाने वाले विषय")}</legend>
          <p className="mt-1 text-xs text-muted">
            {L(
              "Tick chapters, then Choose topics to tick the topics you will teach. A chapter with no topics ticked is planned as a whole. Up to 5.",
              "अध्याय चुनें, फिर 'विषय चुनें' से वे विषय चुनें जो आप पढ़ाएँगे। जिस अध्याय में कोई विषय नहीं चुना, उसकी पूरी योजना बनेगी। अधिकतम 5।",
            )}
          </p>
          <div className="mt-2 w-full">
            <ChapterPicker groups={classGroups} value={chapters} onChange={setChapters} topics={picked} onTopicsChange={setPicked} max={MAX_TOPICS} lang={language} />
          </div>
          {planned.length > 0 && (
            <div className="mt-3 text-sm" aria-live="polite">
              <span className="font-semibold">{L("Today, in this order", "आज, इस क्रम में")}:</span>
              <ol className="mt-1 flex flex-wrap gap-2" aria-label={L("Today's topics", "आज के विषय")}>
                {planned.map((t, i) => (
                  <li key={t} className="chip py-0.5">
                    {i + 1}. {t}
                  </li>
                ))}
              </ol>
            </div>
          )}
          {tooMany && <p className="mt-2 text-sm text-danger">{L("Plan at most 5 topics in one class. Untick some.", "एक कक्षा में अधिकतम 5 विषय। कुछ हटाएँ।")}</p>}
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
            <button type="button" onClick={makeHomework} disabled={homework.state === "loading"} className="btn-primary rounded-pill px-6 py-3 font-bold disabled:opacity-50">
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
