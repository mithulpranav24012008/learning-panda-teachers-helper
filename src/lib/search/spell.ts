import { many } from "../db";
import { queryTerms } from "./query-terms";

/**
 * Query expansion for keyword search:
 * 1. Spelling correction: a query word that never appears in the books is matched to the closest
 *    book word by edit distance (on Unicode code points, so Devanagari works): "संघवात" → "संघवाद",
 *    "photosintesis" → "photosynthesis". Ties go to the more frequent word.
 * 2. Teacher words → textbook words, for phrasing the books do not use ("naming" → "nomenclature").
 */

/** Everyday words teachers use, mapped to the term the NCERT books use. Kept small and specific. */
const SYNONYMS: Record<string, string[]> = {
  naming: ["nomenclature"],
  नामकरण: ["नामपद्धति"],
};

interface Vocab {
  has: Set<string>;
  byLength: Map<number, { term: string; chars: string[]; cnt: number }[]>;
}

let vocab: Vocab | null = null;

/** Book vocabulary (words that occur in at least 3 passages), from the chunk_vocab table. */
async function loadVocab(): Promise<Vocab> {
  if (vocab) return vocab;
  const has = new Set<string>();
  const byLength = new Map<number, { term: string; chars: string[]; cnt: number }[]>();
  let rows: { term: string; cnt: number }[] = [];
  try {
    rows = await many<{ term: string; cnt: number }>("SELECT term, doc AS cnt FROM chunk_vocab WHERE doc >= 3");
  } catch {
    rows = []; // index built before the vocabulary table existed: no correction
  }
  for (const r of rows) {
    has.add(r.term);
    const chars = [...r.term];
    if (chars.length < 4) continue;
    const list = byLength.get(chars.length) ?? [];
    list.push({ term: r.term, chars, cnt: r.cnt });
    byLength.set(chars.length, list);
  }
  return (vocab = { has, byLength });
}

/** Levenshtein distance on code-point arrays, giving up early once it exceeds `max`. */
export function editDistance(a: string[], b: string[], max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Closest book word to a misspelt word, or null. Exported for tests (pass a vocabulary). */
export function closestWord(word: string, v: Pick<Vocab, "has" | "byLength">): string | null {
  if (v.has.has(word)) return null;
  const chars = [...word];
  const isLatin = /^[a-z]+$/.test(word);
  if (chars.length < (isLatin ? 5 : 4)) return null; // too short to correct safely
  const max = chars.length >= 8 ? 2 : 1;
  let best: { term: string; d: number; cnt: number } | null = null;
  for (let len = chars.length - max; len <= chars.length + max; len++) {
    for (const cand of v.byLength.get(len) ?? []) {
      const d = editDistance(chars, cand.chars, max);
      if (d > max) continue;
      if (!best || d < best.d || (d === best.d && cand.cnt > best.cnt)) best = { term: cand.term, d, cnt: cand.cnt };
    }
  }
  return best?.term ?? null;
}

/** Extra search words for a query: spelling corrections and textbook synonyms. */
export async function expansionTerms(query: string): Promise<string[]> {
  const v = (await loadVocab());
  if (!v.has.size) return [];
  const out = new Set<string>();
  for (const t of queryTerms(query)) {
    for (const s of SYNONYMS[t] ?? []) out.add(s);
    const fix = closestWord(t, v);
    if (fix) out.add(fix);
  }
  return [...out];
}
