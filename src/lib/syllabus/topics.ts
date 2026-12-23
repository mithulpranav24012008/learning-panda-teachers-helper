import { many, one } from "../db";

/**
 * Topics inside a chapter, from its numbered headings ("11.4 OHM'S LAW", "2.1 The Aristocracy…"), so a
 * teacher can set homework or a test on part of a chapter. Each topic knows which passages (chunks) it
 * covers, from its heading to the next topic's heading. Activities, figures, exercises, worked solutions and
 * summaries are not topics. When a scanned (OCR) edition has no clean headings, the other-language edition
 * of the same chapter (same numbering) is used for the names and the passages.
 */

export interface Topic {
  id: string;
  title: string;
  chunkIds: string[];
  /** False when the heading ran into body text (a scanned page); used to prefer the other edition's names. */
  clean?: boolean;
}

/** Headings that are not topics: only the word itself, maybe with a number ("Activity 11.2", "Solution :", "EXERCISE 4.1"). */
const SKIP = /^(exercises?|activity|fig\.?|figure|example|solution|summary|what you have learnt|source [a-z]|sources?|discuss|box|table|क्रियाकलाप|चित्र|उदाहरण|हल|अभ्यास|सारांश|आपने क्या सीखा|प्रश्न)\s*[\d.:—–-]*\s*$/i;

/** Short real words that end a line in capitals ("… OF A") and must keep their space when joined. */
const SHORT_WORDS = new Set(["A", "AN", "AND", "AS", "AT", "BY", "FOR", "IN", "IS", "IT", "OF", "ON", "OR", "THE", "TO", "UP"]);

/** "ELECTRIC CURRENT AND CIRCUIT" → "Electric Current and Circuit" (titles printed in capitals). */
export function tidyTitle(t: string): string {
  const s = t.replace(/\s+/g, " ").replace(/[*_#]+/g, "").trim().replace(/[.:]$/, "");
  if (s !== s.toUpperCase() || !/[A-Z]/.test(s)) return s;
  const small = new Set(["a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "the", "to", "with"]);
  return s
    .toLowerCase()
    .split(" ")
    .map((w, i) => (i > 0 && small.has(w) ? w : w.replace(/^(\p{L})/u, (c) => c.toUpperCase())))
    .join(" ")
    .replace(/’s\b/gi, "’s");
}

/** Topics found in a list of chunks (in reading order). Exported for tests. */
export function topicsFromChunks(chunks: { id: string; text: string }[], chapter: number): Topic[] {
  const lines: { chunk: string; text: string; heading: boolean }[] = [];
  for (const c of chunks) {
    for (const raw of c.text.split("\n")) {
      const t = raw.trim();
      if (t) lines.push({ chunk: c.id, text: t.replace(/^#{1,4}\s*/, ""), heading: /^#{1,4}\s/.test(t) });
    }
  }
  const found: { id: string; title: string; chunk: string; clean: boolean }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    // "11.4 Title" (chapter-numbered) or, in a markdown heading, "2.1 Title" / "1 Title" (section-numbered).
    const m = l.text.match(/^(\d{1,2})((?:\.\d{1,2}){0,2})\s+(\S.*)$/u);
    if (!m) continue;
    const numbered = Number(m[1]) === chapter && m[2] !== "";
    if (!numbered && !l.heading) continue;
    let title = m[3];
    if (SKIP.test(title)) continue;
    // Headings broken across lines in the PDF: "11.5 FA" + "CTORS ON WHICH…" + "CONDUCTOR DEPENDS".
    while (lines[i + 1]?.heading && title === title.toUpperCase() && /[A-Z]/.test(title) && lines[i + 1].text === lines[i + 1].text.toUpperCase() && !/^\d/.test(lines[i + 1].text) && title.length < 60) {
      const next = lines[++i].text;
      const last = title.split(" ").at(-1) ?? "";
      title = last.length <= 2 && !SHORT_WORDS.has(last) && /^[A-Z]/.test(next) ? title + next : `${title} ${next}`;
    }
    // A heading run into body text (scans): keep the first few words.
    const clean = l.heading && title.length <= 90;
    if (!clean) title = title.split(/[.।?:;]|\s{2,}/)[0].split(" ").slice(0, 6).join(" ");
    const id = `${m[1]}${m[2]}`;
    if (found.some((f) => f.id === id)) continue;
    found.push({ id, title: tidyTitle(title), chunk: l.chunk, clean });
  }
  // No numbered sections (e.g. Geography): use the headings printed in capitals, which are the book's sections.
  if (found.length < 2) {
    found.length = 0;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!l.heading || l.text !== l.text.toUpperCase() || !/[A-Z]{3}/.test(l.text) || /\d{3,}|^[\d.]+$/.test(l.text) || SKIP.test(l.text)) continue;
      let title = l.text;
      // A one-word line in capitals right after a heading finishes it ("LAND DEGRADATION AND CONSERVATION" + "MEASURES").
      while (
        lines[i + 1]?.heading &&
        /^[A-Z]{3,}$/.test(lines[i + 1].text) &&
        !/^(EXERCISES?|PROJECTS?|ACTIVIT(Y|IES)|GLOSSARY|KEYWORDS|SUMMARY)$/.test(lines[i + 1].text) &&
        title.length < 60
      ) {
        title = `${title} ${lines[++i].text}`;
      }
      if (title.replace(/[^A-Z]/g, "").length < 6 || /\b(EXERCISES?|PROJECT|ACTIVIT(Y|IES)|GLOSSARY|KEYWORDS)\b/.test(title)) continue;
      const key = tidyTitle(title);
      if (found.some((f) => f.title === key)) continue;
      found.push({ id: String(found.length + 1), title: key, chunk: l.chunk, clean: true });
    }
    if (found.length < 2 || found.length > 20) return [];
  }
  const order = chunks.map((c) => c.id);
  return found.map((f, k) => {
    const from = order.indexOf(f.chunk);
    const to = k + 1 < found.length ? Math.max(from + 1, order.indexOf(found[k + 1].chunk) + 1) : order.length;
    return { id: f.id, title: f.title, chunkIds: order.slice(from, to), clean: f.clean };
  });
}

const cache = new Map<string, Topic[]>();

/** Topics of a chapter already loaded by chapterTopics (empty if not loaded yet). */
export function cachedTopics(key: string): Topic[] {
  return cache.get(key) ?? [];
}

function chunksOf(book: string, chapter: number) {
  return many<{ id: string; text: string }>("SELECT id, text FROM chunks WHERE book_code = $1 AND chapter = $2 ORDER BY id", [book, chapter]);
}

/** Topics of a chapter ("jesc1:11"). Empty when the chapter has no numbered sections (e.g. a story or poem). */
export async function chapterTopics(key: string): Promise<Topic[]> {
  if (cache.has(key)) return cache.get(key)!;
  const [book, ch] = key.split(":");
  const chapter = Number(ch);
  let topics = topicsFromChunks(await chunksOf(book, chapter), chapter);
  // Scanned editions: names run into the text. Borrow the other edition's names and passages if they are cleaner.
  const pair = (await one<{ p: string | null }>("SELECT pair_book_code AS p FROM chunks WHERE book_code = $1 AND chapter = $2 LIMIT 1", [book, chapter]))?.p;
  const looksScanned = topics.length < 2 || topics.filter((t) => t.clean === false).length * 2 > topics.length;
  if (pair && looksScanned) {
    const fromPair = topicsFromChunks(await chunksOf(pair, chapter), chapter);
    if (fromPair.length >= Math.max(2, topics.length)) {
      // Same numbering: keep this edition's passages where a topic was found here, else the pair's.
      topics = fromPair.map((p) => ({ ...p, chunkIds: topics.find((t) => t.id === p.id)?.chunkIds ?? p.chunkIds }));
    }
  }
  cache.set(key, topics);
  return topics;
}
