import { estimateTokens } from "../text/tokens";

export interface RechunkOptions {
  /** Aim for chunks of about this many tokens when merging. */
  targetTokens: number;
  /** Never produce a chunk larger than this (before overlap). */
  maxTokens: number;
  /** A trailing chunk smaller than this is merged into the previous one. */
  minTokens: number;
  /** Tokens of the previous chunk to repeat at the start of the next. */
  overlapTokens: number;
}

export const DEFAULT_RECHUNK: RechunkOptions = {
  targetTokens: 420,
  maxTokens: 500,
  minTokens: 120,
  overlapTokens: 50,
};

export interface Piece {
  text: string;
  section: string;
  page_start: number | null;
  page_end: number | null;
}

export interface RechunkedPiece extends Piece {
  overlap_chars: number;
  tokens: number;
}

/** Split text that is too long, at paragraph, then sentence, then word boundaries. */
export function splitLong(text: string, maxTokens: number): string[] {
  if (estimateTokens(text) <= maxTokens) return [text];
  const levels: RegExp[] = [/\n{2,}/, /(?<=[.!?।॥])\s+/, /\s+/];
  for (const sep of levels) {
    const parts = text.split(sep).filter((p) => p.trim().length > 0);
    if (parts.length < 2) continue;
    const joiner = sep.source.startsWith("\\n") ? "\n\n" : " ";
    const out: string[] = [];
    let buf = "";
    for (const part of parts) {
      const candidate = buf ? buf + joiner + part : part;
      if (buf && estimateTokens(candidate) > maxTokens) {
        out.push(buf);
        buf = part;
      } else {
        buf = candidate;
      }
    }
    if (buf) out.push(buf);
    // Recurse for any piece that is still too long (e.g. one huge paragraph).
    return out.flatMap((p) => (estimateTokens(p) > maxTokens ? splitLong(p, maxTokens) : [p]));
  }
  // No separators at all: hard split by characters.
  const approxChars = Math.max(200, Math.floor((text.length * maxTokens) / estimateTokens(text)));
  const out: string[] = [];
  for (let i = 0; i < text.length; i += approxChars) out.push(text.slice(i, i + approxChars));
  return out;
}

/** The last ~n tokens of a text, starting at a word boundary. */
export function tailTokens(text: string, n: number): string {
  if (n <= 0) return "";
  const words = text.split(/\s+/).filter(Boolean);
  const tail: string[] = [];
  for (let i = words.length - 1; i >= 0; i--) {
    tail.unshift(words[i]);
    if (estimateTokens(tail.join(" ")) >= n) break;
  }
  const result = tail.join(" ");
  return result.length >= text.length ? "" : result;
}

/**
 * Re-chunk the ordered pieces of ONE part (a chapter, the answers, or an appendix).
 * Pieces never cross part boundaries because callers pass one part at a time.
 */
export function rechunkPart(pieces: Piece[], opts: RechunkOptions = DEFAULT_RECHUNK): RechunkedPiece[] {
  // 1. Split oversized pieces.
  const small: Piece[] = [];
  for (const p of pieces) {
    const text = p.text.trim();
    if (!text) continue;
    for (const t of splitLong(text, opts.maxTokens)) small.push({ ...p, text: t });
  }

  // 2. Merge neighbours up to the target size.
  const merged: Piece[] = [];
  for (const p of small) {
    const last = merged[merged.length - 1];
    if (last && estimateTokens(last.text + "\n\n" + p.text) <= opts.targetTokens) {
      last.text = last.text + "\n\n" + p.text;
      if (p.section && !last.section.split(" · ").includes(p.section)) {
        last.section = last.section ? `${last.section} · ${p.section}` : p.section;
      }
      last.page_start = minPage(last.page_start, p.page_start);
      last.page_end = maxPage(last.page_end, p.page_end);
    } else {
      merged.push({ ...p });
    }
  }

  // 3. Fold a too-small trailing chunk into the previous one.
  if (merged.length >= 2) {
    const tail = merged[merged.length - 1];
    const prev = merged[merged.length - 2];
    if (
      estimateTokens(tail.text) < opts.minTokens &&
      estimateTokens(prev.text + "\n\n" + tail.text) <= opts.maxTokens
    ) {
      prev.text = prev.text + "\n\n" + tail.text;
      prev.page_end = maxPage(prev.page_end, tail.page_end);
      merged.pop();
    }
  }

  // 4. Add overlap from the previous chunk.
  return merged.map((p, i) => {
    const overlap = i === 0 ? "" : tailTokens(merged[i - 1].text, opts.overlapTokens);
    const text = overlap ? `${overlap}\n\n${p.text}` : p.text;
    return {
      ...p,
      text,
      overlap_chars: overlap ? overlap.length + 2 : 0,
      tokens: estimateTokens(text),
    };
  });
}

function minPage(a: number | null, b: number | null): number | null {
  if (a == null) return b;
  if (b == null) return a;
  return Math.min(a, b);
}

function maxPage(a: number | null, b: number | null): number | null {
  if (a == null) return b;
  if (b == null) return a;
  return Math.max(a, b);
}
