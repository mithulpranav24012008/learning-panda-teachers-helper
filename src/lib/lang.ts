/**
 * Content languages: what kits, plans, homework and tests are written in. NCERT publishes these books in
 * English and Hindi (and Urdu), not Tamil, so Tamil material is written from the English edition's pages
 * and checked against them. The interface itself (buttons, labels) is English or Hindi.
 * Kept free of server code so the browser can import it.
 */
export const CONTENT_LANGS = ["en", "hi", "ta"] as const;
export type ContentLang = (typeof CONTENT_LANGS)[number];

export const LANG_NAMES: Record<ContentLang, string> = { en: "English", hi: "हिन्दी", ta: "தமிழ்" };

/** The interface language that goes with a content language (Tamil content keeps an English interface). */
export function uiFor(lang: ContentLang): "en" | "hi" {
  return lang === "hi" ? "hi" : "en";
}

/** Which NCERT edition to read for a content language (there is no Tamil edition). */
export function editionFor(lang: ContentLang): "en" | "hi" {
  return lang === "hi" ? "hi" : "en";
}

/** The OUTPUT LANGUAGE line for the model. */
export function outputLanguageLine(lang: ContentLang): string {
  return lang === "hi" ? "hi (Hindi, Devanagari)" : lang === "ta" ? "ta (Tamil, Tamil script)" : "en (English)";
}

/** The rule for writing Tamil, added to every system prompt. */
export const TAMIL_RULE =
  '- `language: "ta"`: natural Tamil in Tamil script, the way a good Tamil-medium teacher in Tamil Nadu speaks, using the standard Tamil technical terms of Tamil Nadu school textbooks, with the English term in brackets the first time it appears, e.g. "ஒளிவிலகல் (refraction)". The SOURCES are in English (there is no Tamil NCERT edition): translate faithfully, never add facts. Keep numbers, units, formulas and chemical symbols as in the book. Mnemonics must work in Tamil, not English letters written in Tamil script.';

/** Share of letters in Tamil script. */
export function tamilShare(text: string): number {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return 0;
  return letters.filter((c) => /[\u0B80-\u0BFF]/.test(c)).length / letters.length;
}
