import fs from "node:fs";
import path from "node:path";
import { filterSql, indexDir, searchDb } from "./db";
import type { RankedId } from "./keyword";
import type { SearchFilters } from "./types";

interface VectorIndex {
  dims: number;
  model: string;
  matrix: Float32Array;
  /** rowid in the chunks table for each matrix row. */
  rowids: Int32Array;
  ids: string[];
}

let index: VectorIndex | null | undefined;

/** Load data/index/vectors.bin once. Returns null when embeddings have not been built yet. */
export function vectorIndex(): VectorIndex | null {
  if (index !== undefined) return index;
  const dir = indexDir();
  const binPath = path.join(dir, "vectors.bin");
  const idsPath = path.join(dir, "vector-ids.json");
  if (!fs.existsSync(binPath) || !fs.existsSync(idsPath)) return (index = null);
  const meta = JSON.parse(fs.readFileSync(idsPath, "utf8")) as { model: string; dims: number; ids: string[] };
  const buf = fs.readFileSync(binPath);
  const matrix = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  const rowOf = new Map<string, number>(
    (searchDb().prepare("SELECT rowid, id FROM chunks").all() as RankedId[]).map((r) => [r.id, r.rowid]),
  );
  const rowids = new Int32Array(meta.ids.length);
  meta.ids.forEach((id, i) => (rowids[i] = rowOf.get(id) ?? -1));
  return (index = { dims: meta.dims, model: meta.model, matrix, rowids, ids: meta.ids });
}

/** Rowids allowed by the filters, or null for "all". */
function allowedRowids(filters: SearchFilters): Set<number> | null {
  const { where, params } = filterSql(filters);
  if (where === "1") return null;
  const rows = searchDb().prepare(`SELECT c.rowid AS rowid FROM chunks c WHERE ${where}`).all(params) as { rowid: number }[];
  return new Set(rows.map((r) => r.rowid));
}

/** Cosine search over normalised vectors (a dot product), keeping the top `limit` with a small heap-free insert. */
export function vectorSearch(queryVec: Float32Array, filters: SearchFilters = {}, limit = 50): RankedId[] {
  const idx = vectorIndex();
  if (!idx) return [];
  const allowed = allowedRowids(filters);
  const { dims, matrix, rowids, ids } = idx;
  const topScore: number[] = [];
  const topRow: number[] = [];
  for (let r = 0; r < rowids.length; r++) {
    if (allowed && !allowed.has(rowids[r])) continue;
    let s = 0;
    const off = r * dims;
    for (let d = 0; d < dims; d++) s += matrix[off + d] * queryVec[d];
    if (topScore.length < limit || s > topScore[topScore.length - 1]) {
      let i = topScore.length;
      while (i > 0 && topScore[i - 1] < s) i--;
      topScore.splice(i, 0, s);
      topRow.splice(i, 0, r);
      if (topScore.length > limit) {
        topScore.pop();
        topRow.pop();
      }
    }
  }
  return topRow.map((r) => ({ rowid: rowids[r], id: ids[r] }));
}
