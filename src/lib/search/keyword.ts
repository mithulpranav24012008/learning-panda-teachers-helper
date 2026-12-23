import { many } from "../db";
import { filterSql } from "./db";
import { tsQuery } from "./query-terms";
import type { SearchFilters } from "./types";

export interface RankedId {
  rowid: number;
  id: string;
}

/**
 * Keyword search ranked by ts_rank. Chapter titles (weight A) and section names (B) count more than body
 * text (D), as the FTS5 index's BM25 weights did; normalisation 1 keeps long passages from winning on length.
 */
export async function keywordSearch(query: string, filters: SearchFilters = {}, limit = 50): Promise<RankedId[]> {
  const match = tsQuery(query);
  if (!match) return [];
  const { where, params } = filterSql(filters, 3);
  return many<RankedId>(
    `SELECT c.rowid, c.id FROM chunks c
     WHERE c.tsv @@ to_tsquery('simple', $1) AND ${where}
     ORDER BY ts_rank('{0.25, 0, 0.5, 1.0}', c.tsv, to_tsquery('simple', $1), 1) DESC, c.rowid
     LIMIT $2`,
    [match, limit, ...params],
  );
}
