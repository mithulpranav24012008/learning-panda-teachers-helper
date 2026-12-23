import { loadBooks } from "../syllabus/catalog";
import { many } from "../db";
import { embedQuery } from "./embed-query";
import { keywordSearch, type RankedId } from "./keyword";
import { expansionTerms } from "./spell";
import type { SearchFilters, SearchHit } from "./types";
import { hasVectors, vectorSearch } from "./vector";

export type SearchMode = "keyword" | "vector" | "hybrid";

const RRF_K = 60;

/**
 * Reciprocal-rank fusion: each list contributes 1 / (k + rank) for every chunk it found.
 * Chunks found by both retrievers rise to the top; neither retriever's raw scores need to be comparable.
 */
export function fuse(lists: Record<string, RankedId[]>, k = RRF_K): { rowid: number; id: string; score: number; ranks: Record<string, number> }[] {
  const acc = new Map<number, { rowid: number; id: string; score: number; ranks: Record<string, number> }>();
  for (const [name, list] of Object.entries(lists)) {
    list.forEach((r, i) => {
      const e = acc.get(r.rowid) ?? { rowid: r.rowid, id: r.id, score: 0, ranks: {} };
      e.score += 1 / (k + i + 1);
      e.ranks[name] = i + 1;
      acc.set(r.rowid, e);
    });
  }
  return [...acc.values()].sort((a, b) => b.score - a.score);
}

export interface SearchOptions {
  filters?: SearchFilters;
  mode?: SearchMode;
  limit?: number;
  withText?: boolean;
}

/** Search the syllabus. Falls back to keyword-only when embeddings are not built yet. */
export async function search(query: string, opts: SearchOptions = {}): Promise<SearchHit[]> {
  const { limit = 8, withText = false } = opts;
  // A question typed in Urdu (Arabic script) also searches the Urdu-medium books.
  const letters = query.match(/\p{L}/gu) ?? [];
  const urdu = letters.length > 0 && letters.filter((c) => /[\u0600-\u06FF]/.test(c)).length / letters.length > 0.4;
  const filters = urdu ? { ...opts.filters, includeUrdu: true } : (opts.filters ?? {});
  let mode = opts.mode ?? "hybrid";
  if (mode !== "keyword" && !(await hasVectors())) mode = "keyword";

  // Add spelling corrections and textbook synonyms ("संघवात" → "संघवाद", "naming" → "nomenclature").
  const extra = await expansionTerms(query);
  const expanded = extra.length ? `${query} ${extra.join(" ")}` : query;
  const lists: Record<string, RankedId[]> = {};
  const [kw, vec] = await Promise.all([
    mode !== "vector" ? keywordSearch(expanded, filters, 50) : null,
    // If the embedding model cannot load (no network, no disk), keyword search still answers.
    mode !== "keyword"
      ? embedQuery(expanded)
          .then((v) => vectorSearch(v, filters, 50))
          .catch((e) => (console.warn("vector search skipped:", (e as Error).message), null))
      : null,
  ]);
  if (kw) lists.keyword = kw;
  if (vec) lists.vector = vec;

  const fused = fuse(lists).slice(0, limit);
  await loadBooks().catch(() => []); // book titles for the sources
  if (fused.length === 0) return [];
  const rows = await many<Omit<SearchHit, "score" | "ranks"> & { rowid: number }>(
    `SELECT rowid, id, book_code, class, subject, medium, part, chapter, chapter_title, section,
            page_start, page_end, quality, pair_book_code ${withText ? ", text" : ""}
     FROM chunks WHERE rowid = ANY($1::int[])`,
    [fused.map((f) => f.rowid)],
  );
  const byRow = new Map(rows.map((r) => [r.rowid, r]));
  return fused.map((f) => {
    const row: Partial<typeof rows[number]> = { ...byRow.get(f.rowid)! };
    delete row.rowid;
    return { ...(row as Omit<SearchHit, "score" | "ranks">), score: f.score, ranks: f.ranks };
  });
}
