"use client";

import { pick, uiOf } from "@/lib/ui-text";
import { apiFetch, postToParent } from "@/lib/client/api";
import { chapterPlaceholder, chapterTitle, subjectExamples, type Example } from "./subject-examples";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { AgentResponse, KitResponse, OutputLanguage, PreviousTurn } from "@/agent/types";
import type { SearchFilters } from "@/lib/search/types";
import type { Catalog } from "@/lib/syllabus/catalog";
import { EXAMPLES, t, type UiLang } from "./i18n";
import { KitView } from "./kit-view";
import { BrandMark, SiteNav } from "./site-nav";
import { SiteFooter } from "./site-footer";
import { KitRatingForm } from "./kit-rating";

type Status =
  | { state: "idle" }
  | { state: "loading"; id: number }
  | { state: "done"; res: AgentResponse }
  | { state: "error"; message: string; retry: () => void };

const LANG_OPTIONS: { value: OutputLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
  { value: "ta", label: "தமிழ்" },
  { value: "both", label: "Both · दोनों" },
];

function LanguageSwitch({ value, onChange, ui }: { value: OutputLanguage; onChange: (v: OutputLanguage) => void; ui: UiLang }) {
  return (
    <div role="radiogroup" aria-label={t("outputLanguage", ui)} className="flex rounded-pill border border-line bg-card p-1">
      {LANG_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-pill px-3 py-1.5 text-sm font-semibold transition-colors ${value === o.value ? "bg-brand text-on-brand" : "text-ink hover:bg-brand-tint"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function LoadingSteps({ ui }: { ui: UiLang }) {
  // Counts its own time from mount (the parent remounts it for each question).
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTicks((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);
  const elapsed = ticks / 4;
  const current = elapsed < 2 ? 0 : elapsed < 7 ? 1 : 2;
  const steps = t("steps", ui);
  return (
    <div className="rounded-card border border-card-border bg-card p-6 shadow-card" role="status" aria-live="polite">
      <ol className="flex flex-col gap-3">
        {steps.map((s, i) => (
          <li key={s} className={`flex items-center gap-3 ${i > current ? "text-muted" : "text-ink"}`}>
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                i < current ? "bg-brand text-on-brand" : i === current ? "animate-pulse bg-brand-tint text-brand" : "border border-line"
              }`}
              aria-hidden
            >
              {i < current ? "✓" : i + 1}
            </span>
            <span className={i === current ? "font-semibold" : ""}>{s}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted">{elapsed.toFixed(0)} s</p>
    </div>
  );
}

function Welcome({ ui, onPick, examples }: { ui: UiLang; onPick: (e: Example) => void; examples?: Example[] }) {
  return (
    <div className="rounded-card border border-card-border bg-card p-6 shadow-card sm:p-8">
      <h2 className="font-display text-2xl font-extrabold">{t("welcomeTitle", ui)}</h2>
      <p className="mt-2 max-w-prose text-muted">{t("welcomeBody", ui)}</p>
      <p className="mt-6 text-sm font-semibold text-ink">{t("tryOne", ui)}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {(examples?.length ? examples : (EXAMPLES[ui] as Example[])).map((e) => (
          <li key={e.label}>
            <button type="button" onClick={() => onPick(e)} className="rounded-pill border border-line bg-surface px-4 py-2 text-left text-sm hover:border-brand">
              {e.label} <span className="text-muted">· {t("class", ui)} {e.cls}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MessageCard({ tone, children }: { tone: "info" | "stop" | "error"; children: React.ReactNode }) {
  const border = tone === "info" ? "border-brand/30" : tone === "stop" ? "border-warning/40" : "border-danger/40";
  return <div className={`rounded-card border bg-card p-6 shadow-card ${border}`}>{children}</div>;
}

export interface WorkspaceInitial {
  cls: 10 | 12;
  subject: string;
  chapterKey: string;
  query: string;
  language: OutputLanguage;
  /** The teacher's own subjects per class (from their profile), listed first and picked when there is one. */
  mySubjects?: Record<"10" | "12", string[]>;
}

export function Workspace({ teacher, initial, embedded = false }: { teacher: string; initial: WorkspaceInitial; embedded?: boolean }) {
  const router = useRouter();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [cls, setCls] = useState<10 | 12>(initial.cls);
  const [subject, setSubject] = useState(initial.subject);
  const [chapterKey, setChapterKey] = useState(initial.chapterKey); // "book_code:chapter"
  const [language, setLanguage] = useState<OutputLanguage>(initial.language);
  const [query, setQuery] = useState(initial.query);
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const [previous, setPrevious] = useState<PreviousTurn | undefined>();
  const resultRef = useRef<HTMLDivElement>(null);
  const ui: UiLang = uiOf(language);

  useEffect(() => {
    apiFetch("/api/syllabus")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setCatalog)
      .catch(() => setCatalogError(true));
  }, []);

  const mine = initial.mySubjects;
  const mySubjectFor = (c: 10 | 12) => (mine?.[String(c) as "10" | "12"]?.length === 1 ? mine[String(c) as "10" | "12"][0] : "");
  // The teacher's own subjects first, then the rest.
  const subjects = useMemo(() => {
    const all = catalog?.[String(cls) as "10" | "12"] ?? [];
    const own = new Set(mine?.[String(cls) as "10" | "12"] ?? []);
    return [...all.filter((x) => own.has(x.name)), ...all.filter((x) => !own.has(x.name))];
  }, [catalog, cls, mine]);
  const chapters = useMemo(() => {
    const s = subjects.find((x) => x.name === subject);
    if (!s) return [];
    // One entry per book and chapter; show the edition in the kit's language first.
    const preferHi = language === "hi";
    const books = [...s.books].sort((a, b) => Number(b.medium === (preferHi ? "hi" : "en")) - Number(a.medium === (preferHi ? "hi" : "en")));
    return books.flatMap((b) => b.chapters.map((c) => ({ key: `${b.book_code}:${c.chapter}`, label: `${c.chapter}. ${c.title}`, book: b.title, medium: b.medium })));
  }, [subjects, subject, language]);

  // With a profile (Settings), the sidebar shows only a chapter picker built from the teacher's own subjects.
  const myPairs = useMemo(
    () => (["10", "12"] as const).flatMap((c) => (mine?.[c] ?? []).map((name) => ({ cls: Number(c) as 10 | 12, subject: name }))),
    [mine],
  );
  const profileMode = myPairs.length > 0;
  const myChapters = useMemo(() => {
    if (!catalog) return [];
    const preferHi = language === "hi";
    // A chapter linked from the syllabus that is outside the teacher's subjects is still offered.
    const pairs = subject && !myPairs.some((p) => p.cls === cls && p.subject === subject) ? [...myPairs, { cls, subject }] : myPairs;
    return pairs.flatMap((p) => {
      const s = catalog[String(p.cls) as "10" | "12"]?.find((x) => x.name === p.subject);
      if (!s) return [];
      const books = [...s.books].sort((a, b) => Number(b.medium === (preferHi ? "hi" : "en")) - Number(a.medium === (preferHi ? "hi" : "en")));
      return books.map((b) => ({
        group: `${t("class", ui)} ${p.cls} · ${p.subject}${b.title !== p.subject ? ` · ${b.title}` : ""}`,
        medium: b.medium,
        options: b.chapters.map((c) => ({ key: `${b.book_code}:${c.chapter}`, label: `${c.chapter}. ${c.title}`, cls: p.cls, subject: p.subject, title: c.title, altTitle: c.pair_title })),
      }));
    });
  }, [catalog, myPairs, language, cls, subject, ui]);

  // Example questions about the teacher's own chapters (for the question box and "Try one").
  const myExamples = useMemo(() => subjectExamples(myChapters, ui), [myChapters, ui]);
  const pickedChapter = myChapters.flatMap((g) => g.options.map((o) => ({ ...o, medium: g.medium }))).find((o) => o.key === chapterKey);
  const placeholder = pickedChapter
    ? chapterPlaceholder(chapterTitle(pickedChapter, pickedChapter.medium, ui), pickedChapter.subject, ui)
    : myExamples.length >= 2
      ? `${pick(ui, "A topic or question, e.g.", "कोई विषय या प्रश्न, जैसे")} "${myExamples[0].label}" ${pick(ui, "or", "या")} "${myExamples[1].label}"`
      : t("askPlaceholder", ui);

  const filters = (): SearchFilters => {
    if (profileMode && !chapterKey) {
      // "Any chapter": search all of the teacher's own classes and subjects.
      return { classes: [...new Set(myPairs.map((p) => p.cls))], subjects: [...new Set(myPairs.map((p) => p.subject))] };
    }
    const f: SearchFilters = { classes: [cls] };
    if (subject) f.subjects = [subject];
    if (chapterKey) {
      const [book, ch] = chapterKey.split(":");
      f.book_codes = [book];
      f.chapter = Number(ch);
    }
    return f;
  };

  // The last fresh question (not a follow-up) and the kit it produced in each language, so switching
  // language shows the same question in the other language instead of keeping the old kit on screen.
  const lastAsk = useRef<{ query: string; filters: SearchFilters } | null>(null);
  const kitCache = useRef(new Map<string, AgentResponse>());
  const cacheKey = (q: string, f: SearchFilters, lang: OutputLanguage) => `${q}|${JSON.stringify(f)}|${lang}`;

  const ask = async (q: string, opts: { filters?: SearchFilters; previous?: PreviousTurn; language?: OutputLanguage } = {}) => {
    const text = q.trim();
    if (!text) return;
    const lang = opts.language ?? language;
    const f = opts.filters ?? filters();
    if (!opts.previous) lastAsk.current = { query: text, filters: f };
    const cached = !opts.previous ? kitCache.current.get(cacheKey(text, f, lang)) : undefined;
    if (cached) {
      setStatus({ state: "done", res: cached });
      if (cached.kind === "kit") setPrevious(toPrevious(text, cached));
      return;
    }
    const body = { query: text, language: lang, filters: f, ...(opts.previous ? { previous: opts.previous } : {}) };
    setStatus((prev) => ({ state: "loading", id: prev.state === "loading" ? prev.id + 1 : 0 }));
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    try {
      const r = await apiFetch("/api/query", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90_000),
      });
      if (r.status === 401) {
        router.replace("/sign-in");
        return;
      }
      const data = await r.json();
      if (!r.ok) {
        setStatus({ state: "error", message: data.message ?? "Something went wrong.", retry: () => ask(q, opts) });
        return;
      }
      const res = data as AgentResponse;
      if (!opts.previous && res.kind === "kit") kitCache.current.set(cacheKey(text, f, lang), res);
      setStatus({ state: "done", res });
      if (res.kind === "kit") {
        setPrevious(toPrevious(text, res));
        const first = res.kits.en ?? res.kits.hi;
        postToParent({ type: "ptc:kit", history_id: (res as { history_id?: string }).history_id, topic: first?.topic ?? text, languages: Object.keys(res.kits) });
      }
    } catch (err) {
      const timedOut = (err as Error)?.name === "TimeoutError";
      const message = timedOut
        ? pick(ui, "This is taking too long. Please try again.", "किट बनने में बहुत देर लग रही है। कृपया फिर से कोशिश करें।")
        : pick(ui, "Could not reach the server. Check your connection and try again.", "सर्वर से संपर्क नहीं हो सका। इंटरनेट जाँचें और फिर से कोशिश करें।");
      setStatus({ state: "error", message, retry: () => ask(q, opts) });
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPrevious(undefined);
    ask(query);
  };

  const followUp = (text: string) => {
    if (!previous) return;
    ask(text, { previous, filters: { classes: [cls] } });
  };

  /** Change the kit language. If a kit is on screen, show the same question in the new language. */
  const changeLanguage = (next: OutputLanguage) => {
    setLanguage(next);
    if (status.state !== "done" || status.res.kind !== "kit" || !lastAsk.current) return;
    const kits = status.res.kits;
    const has = next === "both" ? Boolean(kits.en && kits.hi) : Boolean(kits[next]);
    if (has) return;
    ask(lastAsk.current.query, { filters: lastAsk.current.filters, language: next });
  };

  const loading = status.state === "loading";

  return (
    <div className="flex min-h-full flex-col">
      <header className="z-20 bg-surface/70 backdrop-blur-md print:hidden sm:sticky sm:top-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Inside LearningPanda (embedded) its own header and navigation are already on screen. */}
          {embedded ? <span className="font-display text-base font-extrabold text-ink">Panda Teacher Companion</span> : <BrandMark lang={ui} />}
          {!embedded && <SiteNav teacher={teacher} lang={ui} />}
          <LanguageSwitch value={language} onChange={changeLanguage} ui={ui} />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <aside className="print:hidden">
          <div className="flex flex-col gap-4 rounded-card border border-card-border bg-card p-5 shadow-card lg:sticky lg:top-24">
            {profileMode ? (
              <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
                {t("chapter", ui)}
                <select
                  id="chapter"
                  value={chapterKey}
                  onChange={(e) => {
                    const key = e.target.value;
                    setChapterKey(key);
                    const hit = myChapters.flatMap((g) => g.options).find((o) => o.key === key);
                    if (hit) {
                      setCls(hit.cls);
                      setSubject(hit.subject);
                    }
                  }}
                  className="rounded-xl border border-line bg-surface px-3 py-2 font-normal"
                  disabled={!catalog}
                >
                  <option value="">{pick(ui, "Any chapter in my subjects", "मेरे विषयों का कोई भी अध्याय")}</option>
                  {myChapters.map((g) => (
                    <optgroup key={g.group} label={g.group}>
                      {g.options.map((o) => (
                        <option key={o.key} value={o.key} lang={g.medium}>{o.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <span className="mt-1 text-xs font-normal text-muted">
                  {myPairs.map((p) => `${t("class", ui)} ${p.cls} ${p.subject}`).join(" · ")}
                  {!embedded && (
                    <>
                      {" · "}
                      <a href="/settings" className="text-brand underline underline-offset-2">{pick(ui, "Change in Settings", "बदलें")}</a>
                    </>
                  )}
                </span>
              </label>
            ) : (
            <>
            <div>
              <span id="class-label" className="text-sm font-semibold text-ink">{t("class", ui)}</span>
              <div role="radiogroup" aria-labelledby="class-label" className="mt-2 grid grid-cols-2 gap-2">
                {([10, 12] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={cls === c}
                    onClick={() => {
                      setCls(c);
                      setSubject(mySubjectFor(c));
                      setChapterKey("");
                    }}
                    className={`rounded-xl border px-3 py-2 font-semibold ${cls === c ? "border-brand bg-brand-tint text-brand" : "border-line hover:border-brand"}`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {t("subject", ui)}
              <select
                id="subject"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setChapterKey("");
                }}
                className="rounded-xl border border-line bg-surface px-3 py-2 font-normal"
                disabled={!catalog}
              >
                <option value="">{t("anySubject", ui)}</option>
                {subjects.map((s) => (
                  <option key={s.name} value={s.name}>{s.name}{mine?.[String(cls) as "10" | "12"]?.includes(s.name) ? " ★" : ""}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
              {t("chapter", ui)}
              <select
                id="chapter"
                value={chapterKey}
                onChange={(e) => setChapterKey(e.target.value)}
                className="rounded-xl border border-line bg-surface px-3 py-2 font-normal"
                disabled={!subject}
              >
                <option value="">{t("anyChapter", ui)}</option>
                {[...new Set(chapters.map((c) => c.book))].map((book) => (
                  <optgroup key={book} label={book}>
                    {chapters.filter((c) => c.book === book).map((c) => (
                      <option key={c.key} value={c.key} lang={c.medium}>{c.label}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            </>
            )}
            {catalogError && <p className="text-sm text-danger">The syllabus could not be loaded. Run <code>npm run ingest</code> and refresh.</p>}
            <p className="text-xs text-muted">{t("review", ui)}</p>
          </div>
        </aside>

        <section className="flex min-w-0 flex-col gap-6">
          <form onSubmit={onSubmit} className="rounded-card border border-card-border bg-card p-5 shadow-card print:hidden">
            <label htmlFor="query" className="font-display text-lg font-bold text-ink">{t("askLabel", ui)}</label>
            <textarea
              id="query"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (!loading) onSubmit(e);
                }
              }}
              rows={2}
              maxLength={500}
              placeholder={placeholder}
              className="mt-2 w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-base"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted">English · हिन्दी · Hinglish · தமிழ்</p>
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="btn-primary rounded-pill px-6 py-2.5 font-bold text-on-brand shadow-card disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("make", ui)}
              </button>
            </div>
          </form>

          <div ref={resultRef} className="scroll-mt-24" aria-live="polite">
            {status.state === "idle" && (
              <Welcome
                ui={ui}
                examples={myExamples}
                onPick={(e) => {
                  setQuery(e.label);
                  setCls(e.cls);
                  setPrevious(undefined);
                  if (e.chapterKey && e.subject) {
                    // An example about one of the teacher's chapters: ask about exactly that chapter.
                    const [book, ch] = e.chapterKey.split(":");
                    setSubject(e.subject);
                    setChapterKey(e.chapterKey);
                    ask(e.label, { filters: { classes: [e.cls], subjects: [e.subject], book_codes: [book], chapter: Number(ch) } });
                  } else {
                    setSubject(mySubjectFor(e.cls));
                    setChapterKey("");
                    ask(e.label, { filters: { classes: [e.cls] } });
                  }
                }}
              />
            )}
            {status.state === "loading" && <LoadingSteps key={status.id} ui={ui} />}
            {status.state === "error" && (
              <MessageCard tone="error">
                <p className="font-semibold text-ink">{status.message}</p>
                <button type="button" onClick={status.retry} className="mt-4 rounded-pill border border-line px-4 py-2 text-sm font-semibold hover:border-brand">
                  {t("tryAgain", ui)}
                </button>
              </MessageCard>
            )}
            {status.state === "done" && status.res.kind === "clarify" && (
              <MessageCard tone="info">
                <p className="font-semibold text-ink">{status.res.message}</p>
                {status.res.options.length > 0 && (
                  <ul className="mt-4 flex flex-col gap-2">
                    {status.res.options.map((o) => (
                      <li key={o.label}>
                        <button
                          type="button"
                          onClick={() => {
                            const opt = o;
                            if (opt.filters.classes?.[0]) setCls(opt.filters.classes[0] as 10 | 12);
                            ask(opt.query ?? query, { filters: opt.filters });
                          }}
                          className="w-full rounded-xl border border-line px-4 py-3 text-left hover:border-brand"
                        >
                          {o.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </MessageCard>
            )}
            {status.state === "done" && status.res.kind === "refusal" && (
              <MessageCard tone="stop">
                <p className="font-semibold text-ink">{status.res.message}</p>
                {status.res.suggestion && <p className="mt-2 text-muted">{status.res.suggestion}</p>}
              </MessageCard>
            )}
            {status.state === "done" && status.res.kind === "kit" && (
              <div className="flex flex-col gap-4">
                <KitView key={status.res.meta.ms} res={status.res} ui={ui} />
                {(status.res as { history_id?: string }).history_id && (
                  <KitRatingForm key={(status.res as { history_id?: string }).history_id} historyId={(status.res as { history_id?: string }).history_id!} ui={ui} />
                )}
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <span className="text-sm font-semibold text-muted">{t("followUps", ui)}:</span>
                  {[
                    { label: t("simpler", ui), q: pick(ui, "Make it simpler", "इसे और सरल बनाइए") },
                    { label: t("another", ui), q: pick(ui, "Give another example", "एक और उदाहरण दीजिए") },
                    { label: t("shorter", ui), q: pick(ui, "Make it shorter", "इसे छोटा कीजिए") },
                  ].map((f) => (
                    <button key={f.label} type="button" onClick={() => followUp(f.q)} className="rounded-pill border border-line bg-card px-4 py-2 text-sm hover:border-brand">
                      {f.label}
                    </button>
                  ))}
                  {language !== "both" && (
                    <button
                      type="button"
                      onClick={() => changeLanguage(language === "hi" || language === "ta" ? "en" : "hi")}
                      className="rounded-pill border border-line bg-card px-4 py-2 text-sm hover:border-brand"
                    >
                      {language === "hi" || language === "ta" ? t("inEnglish", ui) : t("inHindi", ui)}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {!embedded && <SiteFooter lang={ui} />}
    </div>
  );
}

/** What a follow-up needs to know about the kit it builds on. */
function toPrevious(query: string, res: KitResponse): PreviousTurn {
  const kit = res.kits.en ?? res.kits.hi!;
  const top = res.sources.find((s) => s.chapter != null);
  return {
    query,
    topic: kit.topic,
    language: res.kits.en ? "en" : "hi",
    intent: res.intent,
    chapters: top ? [{ book_code: top.book_code, chapter: top.chapter! }] : [],
  };
}
