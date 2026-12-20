import type { UiLang } from "./i18n";

/** Example questions built from the chapters of the teacher's own subjects (question box and "Try one"). */

export type Example = { label: string; cls: 10 | 12; chapterKey?: string; subject?: string };

/** Languages are taught through texts, so their examples ask for a summary rather than an explanation. */
const LANGUAGE_SUBJECTS = new Set(["English", "Hindi", "Sanskrit", "Urdu"]);

/** A chapter's title in the interface language when the other edition has one. */
export function chapterTitle(o: { title: string; altTitle: string | null }, medium: string, ui: UiLang): string {
  const isHiBook = medium === "hi";
  if (ui === "hi") return isHiBook ? o.title : (o.altTitle ?? o.title);
  return isHiBook ? (o.altTitle ?? o.title) : o.title;
}

export function exampleFor(title: string, subject: string, i: number, ui: UiLang): string {
  const lang = LANGUAGE_SUBJECTS.has(subject);
  const en = [lang ? `Summarise ${title}` : `Explain ${title}`, `5-mark questions on ${title}`, `Plan a 40-minute lesson on ${title}`, `My students get bored in ${title}. How do I hook them?`, `Key terms and misconceptions in ${title}`];
  const hi = [lang ? `${title} का सारांश दीजिए` : `${title} समझाइए`, `${title} पर 5 अंक के प्रश्न`, `${title} पर 40 मिनट की पाठ योजना बनाइए`, `${title} में बच्चों का ध्यान कैसे बनाए रखें?`, `${title} के मुख्य शब्द और भ्रांतियाँ`];
  return (ui === "hi" ? hi : en)[i % 5];
}

export function chapterPlaceholder(title: string, subject: string, ui: UiLang): string {
  return ui === "hi"
    ? `कोई विषय या प्रश्न, जैसे "${exampleFor(title, subject, 0, ui)}" या "${exampleFor(title, subject, 1, ui)}"`
    : `A topic or question, e.g. "${exampleFor(title, subject, 0, ui)}" or "${exampleFor(title, subject, 1, ui)}"`;
}

/**
 * Up to five examples from the teacher's chapters: their subjects in turn, a few chapters apart, each a
 * different kind of request. Books in the interface language come first. Deterministic (no random), so the
 * same teacher sees the same examples.
 */
export function subjectExamples(
  groups: { medium: string; options: { key: string; cls: 10 | 12; subject: string; title: string; altTitle: string | null }[] }[],
  ui: UiLang,
): Example[] {
  const want = ui === "hi" ? "hi" : "en";
  const bySubject = new Map<string, { medium: string; o: (typeof groups)[number]["options"][number] }[]>();
  for (const g of [...groups].sort((a, b) => Number(b.medium === want) - Number(a.medium === want))) {
    for (const o of g.options) {
      const k = `${o.cls}:${o.subject}`;
      const list = bySubject.get(k) ?? [];
      // One edition per chapter number is enough.
      if (!list.some((x) => x.o.title === o.title || x.o.altTitle === o.title)) list.push({ medium: g.medium, o });
      bySubject.set(k, list);
    }
  }
  const subjects = [...bySubject.values()].filter((l) => l.length);
  const out: Example[] = [];
  for (let round = 0; out.length < 5 && round < 5; round++) {
    for (const list of subjects) {
      if (out.length >= 5) break;
      const pick = list[(round * 3 + 1) % list.length];
      const label = exampleFor(chapterTitle(pick.o, pick.medium, ui), pick.o.subject, out.length, ui);
      if (!out.some((e) => e.label === label)) out.push({ label, cls: pick.o.cls, chapterKey: pick.o.key, subject: pick.o.subject });
    }
  }
  return out;
}
