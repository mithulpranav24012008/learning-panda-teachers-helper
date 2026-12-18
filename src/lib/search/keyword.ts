import { filterSql, searchDb } from "./db";
import { ftsMatch } from "./query-terms";
import type { SearchFilters } from "./types";

export interface RankedId {
  rowid: number;
  id: string;
}

/** Keyword search with BM25. Chapter titles and section names weigh more than body text. */
export function keywordSearch(query: string, filters: SearchFilters = {}, limit = 50): RankedId[] {
  const match = ftsMatch(query);
  if (!match) return [];
  const { where, params } = filterSql(filters);
  const sql = `
    SELECT c.rowid AS rowid, c.id AS id
    FROM chunks_fts f JOIN chunks c ON c.rowid = f.rowid
    WHERE chunks_fts MATCH @match AND ${where}
    ORDER BY bm25(chunks_fts, 1.0, 4.0, 2.0)
    LIMIT @limit`;
  return searchDb().prepare(sql).all({ ...params, match, limit }) as RankedId[];
}
