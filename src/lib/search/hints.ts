import type { SearchFilters } from "./types";

/**
 * Read class, subject, chapter number and book part from a teacher's question,
 * e.g. "Summarise Chapter 1 of Class 12 Physics Part 1" or "कक्षा 10 विज्ञान का अध्याय 13".
 */
export interface QueryHints {
  classes: number[];
  /** Subject names as stored in the index, per class. */
  subjects: { 10?: string; 12?: string }[];
  chapter: number | null;
  part: number | null;
}

type SubjectMap = { 10?: string; 12?: string };

/**
 * Order matters: multi-word and more specific names first. Each match is removed before the next
 * pattern runs, so "राजनीति विज्ञान" does not also count as "विज्ञान" (science).
 * English and Hindi (the language subjects) are left out on purpose: "now in English" is a
 * language request, not a subject.
 */
const SUBJECT_PATTERNS: [RegExp, SubjectMap][] = [
  [/political science|civics|राजनीति(?:\s*विज्ञान)?/i, { 10: "Social Science", 12: "Political Science" }],
  [/computer science/i, { 12: "Computer Science" }],
  [/social science|सामाजिक\s*विज्ञान/i, { 10: "Social Science" }],
  [/business studies|व्यवसाय\s*अध्ययन/i, { 12: "Business Studies" }],
  [/home science|गृह\s*विज्ञान/i, { 12: "Home Science" }],
  [/physics|भौतिकी/i, { 10: "Science", 12: "Physics" }],
  [/chemistry|रसायन/i, { 10: "Science", 12: "Chemistry" }],
  [/biology|जीव\s*विज्ञान/i, { 10: "Science", 12: "Biology" }],
  [/psychology|मनोविज्ञान/i, { 12: "Psychology" }],
  [/\bscience\b|विज्ञान/i, { 10: "Science" }],
  [/\bmaths?\b|mathematics|गणित/i, { 10: "Mathematics", 12: "Mathematics" }],
  [/\bhistory\b|इतिहास/i, { 10: "Social Science", 12: "History" }],
  [/geography|भूगोल/i, { 10: "Social Science", 12: "Geography" }],
  [/economics|अर्थशास्त्र/i, { 10: "Social Science", 12: "Economics" }],
  [/sociology|समाजशास्त्र/i, { 12: "Sociology" }],
  [/accountancy|\baccounts\b|लेखाशास्त्र|लेखांकन/i, { 12: "Accountancy" }],
  [/fine art/i, { 12: "Fine Art" }],
];

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
const toAscii = (s: string) => s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));

export function parseHints(query: string): QueryHints {
  let q = toAscii(query);
  const classes = [...q.matchAll(/(?:\bclass|कक्षा)\s*(10|12|x|xii)\b/gi)]
    .map((m) => ({ "10": 10, "12": 12, x: 10, xii: 12 })[m[1].toLowerCase()] as number)
    .filter((c, i, a) => a.indexOf(c) === i);

  const subjects: SubjectMap[] = [];
  for (const [re, map] of SUBJECT_PATTERNS) {
    if (re.test(q)) {
      subjects.push(map);
      q = q.replace(new RegExp(re.source, "gi"), " ");
    }
  }

  const ch = q.match(/(?:\bchapter|\bch\.?|अध्याय)\s*(\d{1,2})\b/i);
  const part = q.match(/\bpart\s*(1|2|i{1,2})\b|भाग\s*(1|2)/i);
  const partNum = part ? ({ "1": 1, "2": 2, i: 1, ii: 2 } as Record<string, number>)[(part[1] ?? part[2]).toLowerCase()] : null;
  return { classes, subjects, chapter: ch ? Number(ch[1]) : null, part: partNum ?? null };
}

export interface BookRef {
  book_code: string;
  class: number;
  subject: string;
}

/**
 * Merge hints into search filters for the classes in scope (from the UI picker, or from the question).
 * A chapter number is only used together with a subject, since "chapter 2" alone is ambiguous.
 */
export function hintsToFilters(hints: QueryHints, base: SearchFilters, books: BookRef[]): SearchFilters {
  const classes = base.classes?.length ? base.classes : hints.classes.length ? hints.classes : [10, 12];
  const filters: SearchFilters = { ...base };
  if (hints.subjects.length && !base.subjects?.length) {
    const subs = new Set<string>();
    for (const map of hints.subjects) for (const c of classes) if (map[c as 10 | 12]) subs.add(map[c as 10 | 12]!);
    if (subs.size) filters.subjects = [...subs];
  }
  if (filters.subjects?.length && hints.chapter != null && base.chapter == null) {
    filters.chapter = hints.chapter;
    if (hints.part != null && !base.book_codes?.length) {
      const codes = books
        .filter((b) => classes.includes(b.class) && filters.subjects!.includes(b.subject) && b.book_code.endsWith(String(hints.part)))
        .map((b) => b.book_code);
      if (codes.length) filters.book_codes = codes;
    }
  }
  return filters;
}
