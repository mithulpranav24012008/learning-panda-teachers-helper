import fs from "node:fs";
import path from "node:path";
import { EMBED_DIMS, gemini, models, withRetry } from "../gemini/client";
import { indexDir } from "./db";

const memory = new Map<string, Float32Array>();
let diskLoaded = false;

function cacheFile() {
  return path.join(indexDir(), "query-embeddings.json");
}

function loadDisk() {
  if (diskLoaded) return;
  diskLoaded = true;
  try {
    const raw = JSON.parse(fs.readFileSync(cacheFile(), "utf8")) as Record<string, number[]>;
    for (const [k, v] of Object.entries(raw)) memory.set(k, Float32Array.from(v));
  } catch {
    /* no cache yet */
  }
}

/** Write the query-embedding cache to disk (used by the eval so reruns cost no API calls). */
export function saveQueryCache() {
  const obj: Record<string, number[]> = {};
  for (const [k, v] of memory) obj[k] = Array.from(v);
  fs.writeFileSync(cacheFile(), JSON.stringify(obj));
}

/** Embed a search query (normalised), with an in-memory and on-disk cache keyed by model and text. */
export async function embedQuery(text: string): Promise<Float32Array> {
  loadDisk();
  const key = `${models.embed}|${text.trim().toLowerCase()}`;
  const hit = memory.get(key);
  if (hit) return hit;
  const res = await withRetry(() =>
    gemini().models.embedContent({
      model: models.embed,
      contents: [text],
      config: { taskType: "RETRIEVAL_QUERY", outputDimensionality: EMBED_DIMS },
    }),
  );
  const values = res.embeddings?.[0]?.values ?? [];
  const n = Math.hypot(...values) || 1;
  const v = Float32Array.from(values, (x) => x / n);
  memory.set(key, v);
  return v;
}
