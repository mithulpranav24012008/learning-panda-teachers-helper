/**
 * Re-checks the research library against the published record:
 * every finding's quote must appear in its paper's abstract, fetched live by DOI from OpenAlex
 * (Semantic Scholar as a fallback). Abstracts are not stored in the repo.
 *
 *   npm run research:check
 *
 * Exits with code 1 if any quote is missing or any abstract cannot be fetched.
 */
import { FINDINGS } from "../../src/lib/pedagogy/research-library";
import { REFERENCES, type ReferenceKey } from "../../src/lib/pedagogy/references";

const HEADERS = { "User-Agent": "panda-teacher-companion-ref-check/1.0" };

/** Same text, ignoring case, spacing, dash and quote-mark variants. */
export function normaliseForQuote(s: string): string {
  return s
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function quoteInAbstract(quote: string, abstract: string): boolean {
  return normaliseForQuote(abstract).includes(normaliseForQuote(quote));
}

async function fetchAbstract(doi: string): Promise<string | null> {
  const oa = await fetch(`https://api.openalex.org/works/doi:${doi}`, { headers: HEADERS }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  let text: string | null = null;
  if (oa?.abstract_inverted_index) {
    const words: string[] = [];
    for (const [w, positions] of Object.entries(oa.abstract_inverted_index as Record<string, number[]>)) for (const p of positions) words[p] = w;
    text = words.join(" ");
  }
  if (!text || text.length < 200) {
    const ss = await fetch(`https://api.semanticscholar.org/graph/v1/paper/DOI:${doi}?fields=abstract`, { headers: HEADERS }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (ss?.abstract && ss.abstract.length > (text?.length ?? 0)) text = ss.abstract;
  }
  return text;
}

async function main() {
  const refs = [...new Set(FINDINGS.map((f) => f.ref))] as ReferenceKey[];
  const abstracts = new Map<ReferenceKey, string | null>();
  for (const key of refs) {
    const doi = REFERENCES[key].url.replace("https://doi.org/", "");
    abstracts.set(key, await fetchAbstract(doi));
    await new Promise((r) => setTimeout(r, 300));
  }
  let failed = 0;
  for (const f of FINDINGS) {
    const abs = abstracts.get(f.ref);
    const ok = abs ? quoteInAbstract(f.quote, abs) : false;
    if (!ok) failed++;
    console.log(`${ok ? "✓" : "✗"} ${f.id.padEnd(30)} ${REFERENCES[f.ref].short}${abs ? "" : "  (abstract not found)"}`);
  }
  console.log(`\n${FINDINGS.length - failed}/${FINDINGS.length} quotes found in their abstracts (${refs.length} papers).`);
  if (failed) process.exit(1);
}

if (process.argv[1]?.endsWith("check-quotes.ts")) main();
