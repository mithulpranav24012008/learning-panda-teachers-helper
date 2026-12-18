import fs from "node:fs";
import path from "node:path";
import { indexDir } from "./db";
import { LOCAL_EMBED_MODEL, embedLocalQuery } from "./local-embed";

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

/** Write the query-embedding cache to disk (used by the eval so reruns are instant). */
export function saveQueryCache() {
  const obj: Record<string, number[]> = {};
  for (const [k, v] of memory) obj[k] = Array.from(v);
  fs.writeFileSync(cacheFile(), JSON.stringify(obj));
}

/** Embed a search query with the local model, cached in memory and on disk by model and text. */
export async function embedQuery(text: string): Promise<Float32Array> {
  loadDisk();
  const key = `${LOCAL_EMBED_MODEL}|${text.trim().toLowerCase()}`;
  const hit = memory.get(key);
  if (hit) return hit;
  const v = await embedLocalQuery(text);
  memory.set(key, v);
  return v;
}
