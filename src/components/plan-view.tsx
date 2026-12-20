"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PlanResponse } from "@/agent/planner";
import type { PlanSegment } from "@/agent/plan-schema";
import type { Interaction, Phase } from "@/lib/pedagogy/levels";
import { Cites, ResearchBehind, SourceList, WarningList } from "./kit-view";
import type { UiLang } from "./i18n";

const PHASE: Record<Phase, { en: string; hi: string; color: string }> = {
  hook: { en: "Hook", hi: "जिज्ञासा", color: "#1f6d00" },
  recall: { en: "Recall", hi: "स्मरण", color: "#5b8c2a" },
  explain: { en: "Explain", hi: "व्याख्या", color: "#2a6f97" },
  demo: { en: "Demo", hi: "प्रदर्शन", color: "#7b4fa0" },
  activity: { en: "Activity", hi: "गतिविधि", color: "#c2410c" },
  discussion: { en: "Discussion", hi: "चर्चा", color: "#a16207" },
  practice: { en: "Practice", hi: "अभ्यास", color: "#0f766e" },
  check: { en: "Check", hi: "जाँच", color: "#4338ca" },
  bridge: { en: "Bridge", hi: "जोड़", color: "#64748b" },
  wrap_up: { en: "Wrap-up", hi: "समापन", color: "#113f04" },
};

const INTERACTION: Record<Interaction, { en: string; hi: string }> = {
  think_pair_share: { en: "Think–pair–share", hi: "सोचो–जोड़ी–बताओ" },
  predict_then_check: { en: "Predict, then check", hi: "अनुमान, फिर जाँच" },
  quick_poll: { en: "Quick poll", hi: "त्वरित मतदान" },
  show_me_board: { en: "Show-me board", hi: "स्लेट पर दिखाओ" },
  turn_and_explain: { en: "Turn and explain", hi: "साथी को समझाओ" },
  spot_the_mistake: { en: "Spot the mistake", hi: "गलती पकड़ो" },
  cold_call: { en: "Cold call", hi: "किसी से भी पूछें" },
  volunteer_demo: { en: "Volunteer demo", hi: "स्वयंसेवक प्रदर्शन" },
  group_task: { en: "Group task", hi: "समूह कार्य" },
  story_and_predict: { en: "Story and predict", hi: "कहानी और अनुमान" },
  board_race: { en: "Board race", hi: "बोर्ड दौड़" },
  individual_practice: { en: "Solo practice", hi: "व्यक्तिगत अभ्यास" },
};

const L = (ui: UiLang, en: string, hi: string) => (ui === "hi" ? hi : en);
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Plain text of the whole plan, for the copy button. */
export function planText(res: PlanResponse): string {
  const p = res.plan;
  return [
    `${p.title} (${res.meta.minutes} min)`,
    "",
    ...p.learning_outcomes.map((o) => `• ${o}`),
    "",
    `Materials: ${p.materials.join(", ")}`,
    `Board: ${p.board_plan}`,
    "",
    ...p.segments.flatMap((s) => [
      `${s.start_minute}–${s.end_minute} min · ${s.phase} · ${s.title}`,
      `  Teacher: ${s.teacher_does}`,
      ...s.say_this.map((l) => `  Say: “${l.text}”`),
      `  Students: ${s.students_do}`,
      `  Check: ${s.check}`,
      `  Watch for: ${s.watch_for.risk} → ${s.watch_for.prevent}`,
    ]),
    "",
    `Exit ticket: ${p.exit_ticket.join(" / ")}`,
    `Homework: ${p.homework}`,
    `Next class: ${p.next_class_hook}`,
  ].join("\n");
}

/** The live class timer: which part should be running now, and what comes next. */
function useClassClock(totalMin: number) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const startedAt = useRef<number | null>(null);
  const base = useRef(0);
  useEffect(() => {
    if (!running) return;
    startedAt.current = Date.now();
    const id = setInterval(() => {
      const s = base.current + (Date.now() - (startedAt.current ?? Date.now())) / 1000;
      setElapsed(Math.min(s, totalMin * 60));
      if (s >= totalMin * 60) setRunning(false);
    }, 1000);
    return () => {
      base.current += (Date.now() - (startedAt.current ?? Date.now())) / 1000;
      clearInterval(id);
    };
  }, [running, totalMin]);
  const reset = () => {
    setRunning(false);
    base.current = 0;
    setElapsed(0);
  };
  return { elapsed, running, start: () => setRunning(true), pause: () => setRunning(false), reset };
}

function Timeline({ segments, total, elapsedMin, ui }: { segments: PlanSegment[]; total: number; elapsedMin: number | null; ui: UiLang }) {
  return (
    <div className="relative">
      <div className="flex h-12 w-full overflow-hidden rounded-2xl border border-line" role="list" aria-label={L(ui, "Class timeline", "कक्षा की समय-रेखा")}>
        {segments.map((s, i) => {
          const len = s.end_minute - s.start_minute;
          const ph = PHASE[s.phase];
          return (
            <a
              key={i}
              role="listitem"
              href={`#part-${i + 1}`}
              title={`${s.start_minute}–${s.end_minute} min · ${ph[ui]} · ${s.title}`}
              className="flex min-w-0 flex-col justify-center border-r border-white/40 px-1.5 text-[0.65rem] font-semibold leading-tight text-white no-underline last:border-r-0 hover:brightness-110"
              style={{ width: `${(len / total) * 100}%`, backgroundColor: ph.color }}
            >
              <span className="truncate">{ph[ui]}</span>
              <span className="truncate opacity-80">{len}′</span>
            </a>
          );
        })}
      </div>
      {elapsedMin != null && (
        <span
          aria-hidden
          className="absolute -top-1 h-14 w-0.5 rounded bg-danger shadow"
          style={{ left: `calc(${Math.min(100, (elapsedMin / total) * 100)}% - 1px)` }}
        />
      )}
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>0′</span>
        <span>{Math.round(total / 2)}′</span>
        <span>{total}′</span>
      </div>
    </div>
  );
}

function SegmentCard({ s, n, index, ui, live }: { s: PlanSegment; n: number; index: Map<string, number>; ui: UiLang; live: boolean }) {
  const ph = PHASE[s.phase];
  return (
    <li id={`part-${n}`} className={`scroll-mt-52 rounded-card border bg-card p-5 shadow-card transition sm:scroll-mt-44 ${live ? "border-danger ring-2 ring-danger/40" : "border-card-border"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-pill px-3 py-1 text-xs font-bold text-white" style={{ backgroundColor: ph.color }}>
          {s.start_minute}–{s.end_minute}′ · {ph[ui]}
        </span>
        <span className="chip chip-green py-0.5">{INTERACTION[s.interaction]?.[ui] ?? s.interaction}</span>
        {s.topic && s.topic !== "all" && <span className="chip py-0.5">{s.topic}</span>}
        {live && <span className="rounded-pill bg-danger px-3 py-1 text-xs font-bold text-white">{L(ui, "Now", "अभी")}</span>}
      </div>
      <h3 className="mt-3 font-display text-xl font-bold">{s.title}</h3>
      <p className="mt-1 text-muted">{s.goal}</p>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wide text-muted">{L(ui, "You do", "आप क्या करें")}</h4>
          <p className="mt-1">{s.teacher_does}</p>
          {s.say_this.length > 0 && (
            <>
              <h4 className="mt-3 text-xs font-bold uppercase tracking-wide text-muted">{L(ui, "Say it like this", "ऐसे कहिए")}</h4>
              <ul className="mt-1 flex flex-col gap-1.5">
                {s.say_this.map((l, i) => (
                  <li key={i} className="rounded-2xl border border-line bg-surface/60 px-3 py-2">
                    <span aria-hidden className="mr-1 text-brand">“</span>
                    {l.text}
                    <Cites ids={l.source_ids} index={index} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-brand/30 bg-brand-tint p-3">
            <h4 className="text-xs font-bold uppercase tracking-wide text-brand">{L(ui, "Every student", "हर विद्यार्थी")}</h4>
            <p className="mt-1">{s.students_do}</p>
          </div>
          <div className="rounded-2xl border border-line p-3">
            <h4 className="text-xs font-bold uppercase tracking-wide text-muted">{L(ui, "Check before moving on", "आगे बढ़ने से पहले जाँचें")}</h4>
            <p className="mt-1">{s.check}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-warning/40 bg-warning/5 p-3 text-sm">
              <h4 className="text-xs font-bold uppercase tracking-wide text-warning">{L(ui, "Attention may slip", "ध्यान भटक सकता है")}</h4>
              <p className="mt-1">{s.watch_for.risk}</p>
            </div>
            <div className="rounded-2xl border border-success/40 bg-success/5 p-3 text-sm">
              <h4 className="text-xs font-bold uppercase tracking-wide text-success">{L(ui, "Prevent it", "पहले से रोकें")}</h4>
              <p className="mt-1">{s.watch_for.prevent}</p>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

/** A full class session plan, with a live timer the teacher can run during the class. */
export function PlanView({ res }: { res: PlanResponse }) {
  const p = res.plan;
  const ui: UiLang = p.language;
  const total = res.meta.minutes;
  const clock = useClassClock(total);
  const [copied, setCopied] = useState(false);
  const index = useMemo(() => new Map(res.sources.map((s, i) => [s.id, i + 1])), [res.sources]);
  const started = clock.elapsed > 0;
  const elapsedMin = started ? clock.elapsed / 60 : null;
  const liveIdx = elapsedMin == null ? -1 : p.segments.findIndex((s) => elapsedMin >= s.start_minute && elapsedMin < s.end_minute);
  const live = liveIdx >= 0 ? p.segments[liveIdx] : null;
  const next = liveIdx >= 0 ? p.segments[liveIdx + 1] : null;
  const finished = elapsedMin != null && elapsedMin >= total;

  // Keep the running part in view when the timer moves on to it.
  const lastLive = useRef(-1);
  useEffect(() => {
    if (liveIdx >= 0 && liveIdx !== lastLive.current) {
      lastLive.current = liveIdx;
      document.getElementById(`part-${liveIdx + 1}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [liveIdx]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(planText(res));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <article lang={ui} className="flex flex-col gap-5" aria-label={p.title}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-extrabold sm:text-3xl">{p.title}</h2>
          <p className="mt-1 text-sm text-muted">
            {total} {L(ui, "minutes", "मिनट")} · {p.segments.length} {L(ui, "parts", "भाग")} · {res.meta.topics.join(" · ")}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button type="button" onClick={copy} className="rounded-pill border border-line bg-card px-4 py-2 text-sm font-semibold hover:border-brand">
            {copied ? L(ui, "Copied", "कॉपी हो गया") : L(ui, "Copy plan", "योजना कॉपी करें")}
          </button>
          <button type="button" onClick={() => window.print()} className="rounded-pill border border-line bg-card px-4 py-2 text-sm font-semibold hover:border-brand">
            {L(ui, "Print", "प्रिंट")}
          </button>
        </div>
      </header>

      <WarningList warnings={res.warnings} />

      {/* Live class timer */}
      <section aria-label={L(ui, "Class timer", "कक्षा टाइमर")} className="cta-band sticky top-2 z-10 rounded-card p-4 print:hidden sm:top-20">
        <div className="flex flex-wrap items-center gap-4">
          <div className="font-display text-3xl font-extrabold tabular-nums" aria-live="off">
            {mmss(clock.elapsed)} <span className="text-base font-semibold text-white/70">/ {total}:00</span>
          </div>
          <div className="min-w-0 flex-1 text-sm" aria-live="polite">
            {finished ? (
              <p className="font-semibold">{L(ui, "Class time is over. Collect the exit tickets.", "कक्षा का समय पूरा। निकास प्रश्न इकट्ठा करें।")}</p>
            ) : live ? (
              <>
                <p className="font-semibold">
                  {L(ui, "Now", "अभी")}: {live.title} · {L(ui, "ends in", "समाप्त होगा")} {mmss(Math.max(0, live.end_minute * 60 - clock.elapsed))}
                </p>
                {next && <p className="text-white/80">{L(ui, "Next", "अगला")}: {next.title} ({PHASE[next.phase][ui]})</p>}
              </>
            ) : (
              <p className="text-white/85">{L(ui, "Start the timer when the class begins; it follows the plan and shows what to do now.", "कक्षा शुरू होते ही टाइमर चलाइए; यह योजना के साथ चलता है और बताता है कि अभी क्या करना है।")}</p>
            )}
          </div>
          <div className="flex gap-2">
            {clock.running ? (
              <button type="button" onClick={clock.pause} className="rounded-pill bg-white/15 px-4 py-2 text-sm font-bold text-white hover:bg-white/25">
                {L(ui, "Pause", "रोकें")}
              </button>
            ) : (
              <button type="button" onClick={clock.start} disabled={finished} className="rounded-pill bg-white px-4 py-2 text-sm font-bold text-brand-deep hover:bg-white/90 disabled:opacity-50">
                {started ? L(ui, "Resume", "जारी रखें") : L(ui, "Start class", "कक्षा शुरू करें")}
              </button>
            )}
            {started && (
              <button type="button" onClick={clock.reset} className="rounded-pill bg-white/15 px-4 py-2 text-sm font-bold text-white hover:bg-white/25">
                {L(ui, "Reset", "रीसेट")}
              </button>
            )}
          </div>
        </div>
      </section>

      <Timeline segments={p.segments} total={total} elapsedMin={elapsedMin} ui={ui} />

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-card border border-card-border bg-card p-5 shadow-card">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{L(ui, "By the end, students will be able to", "कक्षा के अंत तक विद्यार्थी")}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">{p.learning_outcomes.map((o, i) => <li key={i}>{o}</li>)}</ul>
        </section>
        <section className="rounded-card border border-card-border bg-card p-5 shadow-card">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{L(ui, "Before class", "कक्षा से पहले")}</h3>
          {p.materials.length > 0 && <ul className="mt-2 flex flex-wrap gap-2">{p.materials.map((m, i) => <li key={i} className="chip">{m}</li>)}</ul>}
          <p className="mt-3 text-sm"><strong>{L(ui, "Board: ", "श्यामपट्ट: ")}</strong>{p.board_plan}</p>
        </section>
      </div>

      <ol className="flex flex-col gap-4">
        {p.segments.map((s, i) => (
          <SegmentCard key={i} s={s} n={i + 1} index={index} ui={ui} live={i === liveIdx} />
        ))}
      </ol>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-card border border-card-border bg-card p-5 shadow-card">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{L(ui, "Keep every student with you", "हर विद्यार्थी को साथ रखें")}</h3>
          <p className="mt-2"><strong>{L(ui, "If someone falls behind: ", "अगर कोई पीछे रह जाए: ")}</strong>{p.support.struggling}</p>
          <p className="mt-2"><strong>{L(ui, "Fast finishers: ", "जल्दी पूरा करने वाले: ")}</strong>{p.support.fast_finishers}</p>
        </section>
        <section className="rounded-card border border-card-border bg-card p-5 shadow-card">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{L(ui, "Exit ticket (from memory)", "निकास प्रश्न (याद से)")}</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5">{p.exit_ticket.map((q, i) => <li key={i}>{q}</li>)}</ol>
          <p className="mt-3 text-sm"><strong>{L(ui, "Homework: ", "गृहकार्य: ")}</strong>{p.homework}</p>
        </section>
      </div>
      <p className="rounded-xl border border-brand/30 bg-brand-tint px-4 py-3"><strong>{L(ui, "End on a cliffhanger: ", "अगली कक्षा के लिए जिज्ञासा: ")}</strong>{p.next_class_hook}</p>

      <ResearchBehind ids={p.research_ids} ui={ui} />
      <SourceList sources={res.sources} ui={ui} />
      <p className="text-xs text-muted">
        {L(ui, "For teachers. Review the plan before class.", "शिक्षकों के लिए। कक्षा से पहले योजना जाँच लें।")} · {res.meta.model} · {(res.meta.ms / 1000).toFixed(1)} s
      </p>
    </article>
  );
}
