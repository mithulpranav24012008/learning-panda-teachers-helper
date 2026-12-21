import { TA } from "./ta-strings";

/**
 * Interface text in English, Hindi and Tamil. Components keep their English and Hindi text side by side;
 * Tamil comes from one table keyed by the English text (src/lib/ta-strings.ts), so a label only needs adding
 * there once. Numbers in the English text are matched with "#" (e.g. "# questions"), so counts work too.
 * Text not in the table stays in English.
 */
export type UiLang = "en" | "hi" | "ta";

export function taOf(en: string): string {
  const exact = TA[en];
  if (exact !== undefined) return exact;
  const nums: string[] = [];
  const key = en.replace(/\d+(?:\.\d+)?/g, (n) => (nums.push(n), "#"));
  const t = nums.length ? TA[key] : undefined;
  if (t === undefined) return en;
  let i = 0;
  return t.replace(/#/g, () => nums[i++] ?? "#");
}

/** Pick the English, Hindi or Tamil text. `ta` overrides the table for text built from names. */
export function pick(lang: string | undefined | null, en: string, hi: string, ta?: string): string {
  if (lang === "hi") return hi;
  if (lang === "ta") return ta ?? taOf(en);
  return en;
}

/** For label tables shaped { en, hi } (optionally with ta). */
export function lbl(o: { en: string; hi: string; ta?: string }, lang: string | undefined | null): string {
  return pick(lang, o.en, o.hi, o.ta);
}

/** The interface language for a content language ("both" shows English). */
export function uiOf(lang: string | undefined | null): UiLang {
  return lang === "hi" || lang === "ta" ? lang : "en";
}

/** English text, in Tamil when the language is Tamil (for messages that have no Hindi version). */
export function taIf(lang: string | undefined | null, en: string): string {
  return lang === "ta" ? taOf(en) : en;
}
