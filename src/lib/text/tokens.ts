const DEVANAGARI_START = 0x0900;
const DEVANAGARI_END = 0x097f;

export function isDevanagari(codePoint: number): boolean {
  return codePoint >= DEVANAGARI_START && codePoint <= DEVANAGARI_END;
}

/**
 * Rough token estimate that works for English and Hindi without a tokenizer.
 * Latin text averages about 4 characters per token; Devanagari about 2.5.
 */
export function estimateTokens(text: string): number {
  let devanagari = 0;
  let other = 0;
  for (const ch of text) {
    if (/\s/.test(ch)) {
      other += 0.25;
      continue;
    }
    if (isDevanagari(ch.codePointAt(0)!)) devanagari++;
    else other++;
  }
  return Math.ceil(other / 4 + devanagari / 2.5);
}

/** Share of letters (including combining marks) that are Devanagari. 0 when there are no letters. */
export function devanagariShare(text: string): number {
  let letters = 0;
  let dev = 0;
  for (const ch of text) {
    if (!/[\p{L}\p{M}]/u.test(ch)) continue;
    letters++;
    if (isDevanagari(ch.codePointAt(0)!)) dev++;
  }
  return letters === 0 ? 0 : dev / letters;
}

/** Share of non-space characters that are letters, marks or digits. Low values suggest OCR noise. */
export function letterShare(text: string): number {
  let nonSpace = 0;
  let letters = 0;
  for (const ch of text) {
    if (/\s/.test(ch)) continue;
    nonSpace++;
    if (/[\p{L}\p{M}\p{N}]/u.test(ch)) letters++;
  }
  return nonSpace === 0 ? 0 : letters / nonSpace;
}
