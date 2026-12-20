"use client";

import { useState } from "react";
import type { ChapterGroup } from "@/lib/profile";

/** Pick up to `max` chapters from the teacher's own books (grouped by class, subject and book). */
export function ChapterPicker({ groups, value, onChange, max, hi }: { groups: ChapterGroup[]; value: string[]; onChange: (v: string[]) => void; max: number; hi: boolean }) {
  const [open, setOpen] = useState<string | null>(groups[0]?.label ?? null);
  const toggle = (key: string) => onChange(value.includes(key) ? value.filter((k) => k !== key) : value.length < max ? [...value, key] : value);
  const titleOf = (key: string) => groups.flatMap((g) => g.chapters).find((c) => c.key === key)?.title ?? key;
  return (
    <div>
      {value.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2" aria-label={hi ? "चुने गए अध्याय" : "Chosen chapters"}>
          {value.map((k) => (
            <li key={k}>
              <button type="button" onClick={() => toggle(k)} className="chip chip-green" aria-label={`${hi ? "हटाएँ" : "Remove"} ${titleOf(k)}`}>
                {titleOf(k)} ✕
              </button>
            </li>
          ))}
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
                      <input type="checkbox" checked={value.includes(c.key)} onChange={() => toggle(c.key)} disabled={!value.includes(c.key) && value.length >= max} className="mt-1 accent-[var(--brand)]" />
                      {c.title}
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{hi ? `अधिकतम ${max} अध्याय।` : `Up to ${max} chapters.`}</p>
    </div>
  );
}
