"use client";

import { pick } from "@/lib/ui-text";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client/api";
import type { ChapterGroup } from "@/lib/profile";

type TopicList = { id: string; title: string }[];

/**
 * Pick up to `max` chapters from the teacher's own books (grouped by class, subject and book), then, for each
 * chosen chapter, optionally the topics inside it. No topics ticked means the whole chapter.
 */
export function ChapterPicker({
  groups,
  value,
  onChange,
  topics,
  onTopicsChange,
  max,
  lang,
}: {
  groups: ChapterGroup[];
  value: string[];
  onChange: (v: string[]) => void;
  topics: Record<string, string[]>;
  onTopicsChange: (t: Record<string, string[]>) => void;
  max: number;
  lang: string;
}) {
  const [open, setOpen] = useState<string | null>(groups[0]?.label ?? null);
  const [lists, setLists] = useState<Record<string, TopicList | "loading" | "error">>({});
  const [topicsOpen, setTopicsOpen] = useState<string | null>(null);
  const titleOf = (key: string) => groups.flatMap((g) => g.chapters).find((c) => c.key === key)?.title ?? key;

  // Load the topics of each newly chosen chapter once.
  useEffect(() => {
    for (const key of value) {
      if (lists[key]) continue;
      setLists((l) => ({ ...l, [key]: "loading" }));
      apiFetch(`/api/chapter-topics?chapter=${encodeURIComponent(key)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d: { topics: TopicList }) => setLists((l) => ({ ...l, [key]: d.topics })))
        .catch(() => setLists((l) => ({ ...l, [key]: "error" })));
    }
  }, [value, lists]);

  const toggleChapter = (key: string) => {
    if (value.includes(key)) {
      onChange(value.filter((k) => k !== key));
      const { [key]: _removed, ...rest } = topics;
      void _removed;
      onTopicsChange(rest);
    } else if (value.length < max) onChange([...value, key]);
  };
  const toggleTopic = (key: string, id: string) => {
    const cur = topics[key] ?? [];
    onTopicsChange({ ...topics, [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  return (
    <div>
      {value.length > 0 && (
        <ul className="mb-3 flex flex-col gap-2" aria-label={pick(lang, "Chosen chapters", "चुने गए अध्याय")}>
          {value.map((k) => {
            const list = lists[k];
            const chosen = topics[k] ?? [];
            return (
              <li key={k} className="rounded-2xl border border-brand/40 bg-brand-tint/40 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{titleOf(k)}</span>
                  {Array.isArray(list) && list.length > 0 && (
                    <button
                      type="button"
                      aria-expanded={topicsOpen === k}
                      onClick={() => setTopicsOpen(topicsOpen === k ? null : k)}
                      className="rounded-pill border border-line bg-card px-3 py-1 text-sm hover:border-brand"
                      aria-label={`${pick(lang, "Choose topics", "विषय चुनें")}: ${titleOf(k)}`}
                    >
                      {chosen.length ? pick(lang, `${chosen.length} topic${chosen.length > 1 ? "s" : ""}`, `${chosen.length} विषय`) : pick(lang, "Whole chapter", "पूरा अध्याय")} {topicsOpen === k ? "▴" : "▾"}
                    </button>
                  )}
                  {Array.isArray(list) && list.length === 0 && <span className="text-xs text-muted">{pick(lang, "No separate topics in this chapter", "इस अध्याय में अलग विषय नहीं हैं")}</span>}
                  {list === "loading" && <span className="text-xs text-muted">{pick(lang, "Loading topics…", "विषय लोड हो रहे हैं…")}</span>}
                  <button type="button" onClick={() => toggleChapter(k)} className="ml-auto rounded-full px-2 text-muted hover:text-danger" aria-label={`${pick(lang, "Remove", "हटाएँ")} ${titleOf(k)}`}>
                    ✕
                  </button>
                </div>
                {topicsOpen === k && Array.isArray(list) && list.length > 0 && (
                  <div className="mt-2 rounded-2xl border border-line bg-surface p-3">
                    <p className="mb-2 text-xs text-muted">{pick(lang, "Leave all unticked for the whole chapter.", "कोई विषय न चुनें तो पूरा अध्याय लिया जाएगा।")}</p>
                    <ul className="grid gap-1 sm:grid-cols-2">
                      {list.map((t) => (
                        <li key={t.id}>
                          <label className={`flex items-start gap-2 text-sm ${t.id.split(".").length > 2 ? "pl-5" : ""}`}>
                            <input type="checkbox" checked={chosen.includes(t.id)} onChange={() => toggleTopic(k, t.id)} className="mt-1 accent-[var(--brand)]" />
                            <span>
                              <span className="text-muted">{t.id}</span> {t.title}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {chosen.length > 0 && topicsOpen !== k && Array.isArray(list) && (
                  <p className="mt-1 text-xs text-muted">{list.filter((t) => chosen.includes(t.id)).map((t) => `${t.id} ${t.title}`).join(" · ")}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-col gap-2">
        {groups.map((g) => (
          <div key={g.label} className="rounded-2xl border border-line">
            <button type="button" onClick={() => setOpen(open === g.label ? null : g.label)} aria-expanded={open === g.label} className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-semibold">
              {g.label}
              <span aria-hidden>{open === g.label ? "▴" : "▾"}</span>
            </button>
            {open === g.label && (
              <ul className="grid gap-1 border-t border-line px-4 py-3 sm:grid-cols-2" lang={g.medium}>
                {g.chapters.map((c) => (
                  <li key={c.key}>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" checked={value.includes(c.key)} onChange={() => toggleChapter(c.key)} disabled={!value.includes(c.key) && value.length >= max} className="mt-1 accent-[var(--brand)]" />
                      {c.title}
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{pick(lang, `Up to ${max} chapters. For each one you can pick specific topics.`, `अधिकतम ${max} अध्याय। हर अध्याय में चाहें तो विशेष विषय चुनें।`)}</p>
    </div>
  );
}
