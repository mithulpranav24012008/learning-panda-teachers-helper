import { many, one } from "../db";
import { filterSql } from "./db";
import type { RankedId } from "./keyword";
import type { SearchFilters } from "./types";

let ready: boolean | null = null;

/** True once passage embeddings are loaded into the database (otherwise search is keyword-only). */
export async function hasVectors(): Promise<boolean> {
  if (ready === null) ready = Boolean((await one<{ ok: boolean }>("SELECT EXISTS (SELECT 1 FROM chunks WHERE embedding IS NOT NULL) AS ok"))?.ok);
  return ready;
}

/** Nearest passages by cosine distance (pgvector), within the filters. Vectors are normalised. */
export async function vectorSearch(queryVec: Float32Array, filters: SearchFilters = {}, limit = 50): Promise<RankedId[]> {
  if (!(await hasVectors())) return [];
  const { where, params } = filterSql(filters, 3);
  const vec = `[${Array.from(queryVec, (x) => x.toFixed(6)).join(",")}]`;
  return many<RankedId>(
    `SELECT c.rowid, c.id FROM chunks c
     WHERE c.embedding IS NOT NULL AND ${where}
     ORDER BY c.embedding OPERATOR(extensions.<=>) $1::extensions.vector
     LIMIT $2`,
    [vec, limit, ...params],
  );
}
