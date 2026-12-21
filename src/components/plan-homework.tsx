"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/client/api";
import { pick } from "@/lib/ui-text";
import { editionMedium } from "@/lib/syllabus/editions";
import type { PlanResponse } from "@/agent/planner";
import type { HomeworkResponse } from "@/agent/assess";
import { Stepper } from "./assess-forms";
import { HomeworkView } from "./assess-view";

type State = { state: "idle" } | { state: "loading" } | { state: "done"; res: HomeworkResponse } | { state: "message"; text: string };

/**
 * "Homework for this lesson": under a new plan, and under a plan opened from History (for after the class).
 * Uses the chapters and topics ticked for the plan; a plan saved before those were kept falls back to the
 * chapters its facts came from. At most 4 chapters (the homework limit).
 */
export function PlanHomework({
  plan,
  language,
  inline = false,
  onResult,
}: {
  plan: PlanResponse;
  language: "en" | "hi" | "ta";
  /** Inside the planner's own card (no card of its own). */
  inline?: boolean;
  /** When given, the homework sheet is handed to the parent to show (e.g. below the plan) instead of here. */
  onResult?: (res: HomeworkResponse) => void;
}) {
  const L = (en: string, hi: string) => pick(language, en, hi);
  const [count, setCount] = useState(6);
  const [easy, setEasy] = useState(2);
  const [hard, setHard] = useState(1);
  const [hw, setHw] = useState<State>({ state: "idle" });

  const chapters = (() => {
    if (plan.meta.chapters?.length) return plan.meta.chapters.slice(0, 4);
    const want = editionMedium(language);
    const keys = (only: boolean) => [...new Set(plan.sources.filter((s) => s.chapter != null && (!only || s.medium === want)).map((s) => `${s.book_code}:${s.chapter}`))];
    return (keys(true).length ? keys(true) : keys(false)).slice(0, 4);
  })();
  const topics = Object.fromEntries(Object.entries(plan.meta.topic_ids ?? {}).filter(([k, t]) => chapters.includes(k) && t.length));

  const generate = async () => {
    if (!chapters.length) return setHw({ state: "message", text: L("No chapters to set homework from.", "गृहकार्य के लिए कोई अध्याय नहीं मिला।") });
    setHw({ state: "loading" });
    try {
      const r = await apiFetch("/api/homework", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chapters, questions: count, easy, challenging: hard, include_review: false, topics, language }),
        signal: AbortSignal.timeout(180_000),
      });
      const data = await r.json().catch(() => null);
      if (r.ok && data?.kind === "homework") {
        onResult?.(data as HomeworkResponse);
        return setHw({ state: "done", res: data as HomeworkResponse });
      }
      setHw({ state: "message", text: data?.message ?? L("Something went wrong. Please try again.", "कुछ गड़बड़ हुई। फिर से कोशिश करें।") });
    } catch {
      setHw({ state: "message", text: L("The request took too long. Please try again.", "अनुरोध में बहुत समय लगा। फिर से कोशिश करें।") });
    }
  };

  const setTotal = (n: number) => {
    setCount(n);
    setHard((h) => Math.min(h, n));
    setEasy((e) => Math.min(e, n - Math.min(hard, n)));
  };

  return (
    <>
      <section
        aria-label={L("Homework for this lesson", "इस पाठ का गृहकार्य")}
        className={`flex flex-col gap-4 print:hidden ${inline ? "mt-6 border-t border-line pt-6" : "rounded-card border border-card-border bg-card p-5 shadow-card sm:p-6"}`}
      >
        <div>
          <h2 className="font-display text-xl font-extrabold">{L("Homework for this lesson", "इस पाठ का गृहकार्य")}</h2>
          <p className="mt-1 text-sm text-muted">
            {L("Questions on the topics this plan covers", "इस योजना के विषयों पर प्रश्न")}: <span className="font-semibold text-ink">{plan.meta.topics.join(", ")}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-6">
          <div className="flex flex-col gap-1 text-sm font-semibold">
            <span>{L("Number of questions", "प्रश्नों की संख्या")}</span>
            <Stepper value={count} min={2} max={20} label={L("Homework questions", "गृहकार्य प्रश्न")} onChange={setTotal} />
          </div>
          <div className="flex flex-col gap-1 text-sm font-semibold">
            <span>{L("Easy", "आसान")}</span>
            <Stepper value={easy} min={0} max={count - hard} label={L("Easy homework questions", "आसान गृहकार्य प्रश्न")} onChange={setEasy} />
          </div>
          <div className="flex flex-col gap-1 text-sm font-semibold">
            <span>{L("Challenging", "कठिन")}</span>
            <Stepper value={hard} min={0} max={count - easy} label={L("Challenging homework questions", "कठिन गृहकार्य प्रश्न")} onChange={setHard} />
          </div>
          <div className="flex flex-col gap-1 text-sm font-semibold">
            <span>{L("Medium (the rest)", "मध्यम (बाकी)")}</span>
            <span className="inline-block w-12 rounded-pill bg-brand-tint py-1.5 text-center tabular-nums text-brand">{count - easy - hard}</span>
          </div>
          <button type="button" onClick={generate} disabled={hw.state === "loading"} className="btn-primary rounded-pill px-6 py-3 font-bold disabled:opacity-50">
            {hw.state === "loading" ? L("Generating homework…", "गृहकार्य बन रहा है…") : L("Generate homework", "गृहकार्य बनाइए")}
          </button>
        </div>
        {hw.state === "done" && onResult && (
          <p role="status" className="text-sm text-success">
            {L("Homework ready: it is below the plan.", "गृहकार्य तैयार है: योजना के नीचे देखें।")}
          </p>
        )}
        {hw.state === "message" && (
          <p role="alert" className="text-sm text-danger">
            {hw.text}
          </p>
        )}
      </section>
      {hw.state === "done" && !onResult && <HomeworkView key={hw.res.meta.ms} res={hw.res} />}
    </>
  );
}
