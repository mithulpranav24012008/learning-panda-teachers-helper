import type { Medium } from "./types";
import { devanagariShare } from "../text/tokens";

/** Pairs of English-medium and Hindi-medium books that do not follow the e↔h code pattern. */
const SPECIAL_PAIRS: Record<string, string> = {
  lehe1: "lehh1",
  lehh1: "lehe1",
  lehe2: "lehh2",
  lehh2: "lehe2",
};

/**
 * The book code of the same book in the other medium (English ↔ Hindi), by NCERT's code pattern:
 * second letter 'e' = English, 'h' = Hindi (jesc1 ↔ jhsc1, leph1 ↔ lhph1).
 * Returns null when the counterpart is not in `known`.
 */
export function pairBookCode(code: string, known: Set<string>): string | null {
  let candidate: string | null = SPECIAL_PAIRS[code] ?? null;
  if (!candidate && /^[jl][eh]/.test(code)) {
    candidate = code[0] + (code[1] === "e" ? "h" : "e") + code.slice(2);
  }
  // Urdu-medium editions pair with the English edition (one way: English keeps its Hindi pair).
  if (!candidate && /^[jl]u/.test(code)) candidate = code[0] + "e" + code.slice(2);
  return candidate && known.has(candidate) ? candidate : null;
}

/** Section labels and stray text that the extractor sometimes picked up as a chapter title. */
const BOGUS_TITLES = [
  /^before you read$/i,
  /^prose$/i,
  /^poetry$/i,
  /^section [ivx]+\b/i,
  /^objectives?$/i,
  /^उद्देश्य$/,
  /^शिक्षक के लिए निर्देश$/,
  /^विषयवस्तु$/,
  /^इकाई\b/,
  /^(काव्य|गद्य|पद्य) खंड$/,
  /^chapter\s*\d*$/i,
  /^अध्याय\s*\d*$/,
];

/** Remove extraction artefacts: markup, "CHAPTER" words, chapter numbers, odd spacing. */
export function cleanTitle(raw: string | null | undefined): string {
  if (!raw) return "";
  let t = raw
    .replace(/[_^]\{([^}]*)\}/g, "$1") // _{CHAPTER} → CHAPTER
    .replace(/CHAPTER\s*\d*|\bChapter\s+\d+\b/g, " ")
    .replace(/अध्याय\s*\d+/g, " ")
    .replace(/^\s*\d+[.:)]?\s+/, "") // leading "4 " or "4. "
    .replace(/\s+\d+\s*$/, "") // trailing page or chapter number
    .replace(/\s+/g, " ")
    .trim();
  // ALL-CAPS English → Title Case (keeps short words lower-case).
  if (/[A-Z]/.test(t) && t === t.toUpperCase() && /^[\x00-\x7F]+$/.test(t)) {
    const small = new Set(["and", "of", "the", "in", "to", "for", "a", "an", "on", "its", "with"]);
    t = t
      .toLowerCase()
      .split(" ")
      .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(" ");
  }
  return t;
}

/** Share of letters in Arabic script (Urdu). */
function arabicShare(text: string): number {
  const letters = text.match(/\p{L}/gu) ?? [];
  return letters.length ? letters.filter((c) => /[\u0600-\u06FF]/.test(c)).length / letters.length : 0;
}

/** True when a cleaned title is clearly not a chapter title. */
export function isBogusTitle(title: string, medium: Medium): boolean {
  if (title.length < 2) return true;
  if (title.length > 70) return true; // a sentence of body text, not a title
  if (/^[a-z]/.test(title)) return true; // starts mid-sentence
  if (BOGUS_TITLES.some((re) => re.test(title))) return true;
  if (medium === "fr") return false; // CBSE's French book: titles come from its running headers
  if (medium === "ur") return arabicShare(title) < 0.5; // Urdu titles come from the Gemini transcription
  if (medium !== "en" && devanagariShare(title) < 0.5) return true; // OCR junk or English in a Hindi book
  return false;
}

export interface TitleInput {
  book_code: string;
  chapter: number | null;
  medium: Medium;
  raw: string | null;
  /** Clean title of the same chapter in the paired book, if known. */
  pair_title?: string | null;
}

/**
 * Pick the best display title for a chapter:
 * a curated override, else the cleaned source title, else a fallback built from the chapter number
 * (with the paired book's title in brackets when one is known).
 */
export function resolveTitle(input: TitleInput, overrides: Record<string, string>): string {
  const key = `${input.book_code}:${input.chapter}`;
  if (overrides[key]) return overrides[key];
  const cleaned = cleanTitle(input.raw);
  if (cleaned && !isBogusTitle(cleaned, input.medium)) return cleaned;
  const label = input.medium === "en" ? "Chapter" : input.medium === "fr" ? "Leçon" : input.medium === "ur" ? "باب" : "अध्याय";
  const num = input.chapter ?? "";
  return input.pair_title ? `${label} ${num} (${input.pair_title})` : `${label} ${num}`.trim();
}
