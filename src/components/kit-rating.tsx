"use client";

import { pick } from "@/lib/ui-text";
import { apiFetch } from "@/lib/client/api";
import { useState } from "react";
import { RUBRIC, type KitRating, type RubricKey } from "@/lib/pedagogy/rubric";
import type { UiLang } from "./i18n";

/** The teacher's yes/no checklist for a saved kit. Answers feed `npm run eval:ratings`. */
export function KitRatingForm({ historyId, initial, ui }: { historyId: string; initial?: KitRating | null; ui: UiLang }) {
  const [answers, setAnswers] = useState<Partial<Record<RubricKey, boolean>>>(initial?.answers ?? {});
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">(initial ? "saved" : "idle");

  const set = (key: RubricKey, value: boolean) => {
    setAnswers((a) => ({ ...a, [key]: a[key] === value ? undefined : value }));
    setState("idle");
  };

  const save = async () => {
    setState("saving");
    const r = await apiFetch(`/api/history/${historyId}/rating`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answers, comment }),
    }).catch(() => null);
    setState(r?.ok ? "saved" : "error");
  };

  return (
    <section aria-labelledby={`rate-${historyId}`} className="rounded-card border border-card-border bg-card p-5 shadow-card print:hidden">
      <h3 id={`rate-${historyId}`} className="font-display text-lg font-bold">{pick(ui, "Rate this kit", "इस किट को परखें")}</h3>
      <p className="mt-1 text-sm text-muted">
        {pick(ui, "Your answers are counted in our teaching-quality check.", "आपके उत्तर शिक्षण गुणवत्ता की जाँच में गिने जाते हैं।")}
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {RUBRIC.map((item) => (
          <li key={item.key} className="flex flex-wrap items-center justify-between gap-2">
            <span id={`q-${historyId}-${item.key}`}>{pick(ui, item.en, item.hi)}</span>
            <span role="group" aria-labelledby={`q-${historyId}-${item.key}`} className="flex gap-1">
              {[true, false].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  aria-pressed={answers[item.key] === v}
                  onClick={() => set(item.key, v)}
                  className={`rounded-pill border px-4 py-1 text-sm font-semibold ${answers[item.key] === v ? (v ? "border-brand bg-brand text-on-brand" : "border-danger bg-danger text-white") : "border-line hover:border-brand"}`}
                >
                  {v ? (pick(ui, "Yes", "हाँ")) : pick(ui, "No", "नहीं")}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <label className="mt-3 flex flex-col gap-1 text-sm font-semibold">
        {pick(ui, "Comment (optional)", "टिप्पणी (वैकल्पिक)")}
        <textarea
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            setState("idle");
          }}
          maxLength={500}
          rows={2}
          className="rounded-2xl border border-line bg-surface px-4 py-2 font-normal"
        />
      </label>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" onClick={save} disabled={state === "saving" || !Object.values(answers).some((v) => v !== undefined)} className="btn-primary rounded-pill px-5 py-2 text-sm font-bold disabled:opacity-50">
          {pick(ui, "Save rating", "रेटिंग सहेजें")}
        </button>
        <span role="status" className="text-sm text-muted">
          {state === "saved" ? (pick(ui, "Saved ✓", "सहेजा गया ✓")) : state === "error" ? (pick(ui, "Could not save", "सहेजा नहीं जा सका")) : ""}
        </span>
      </div>
    </section>
  );
}
