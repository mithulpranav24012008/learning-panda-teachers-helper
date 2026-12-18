/**
 * Step 4 of ingestion: embed every chunk with the Gemini embedding model.
 * Resumable: finished batches are appended to data/index/embeddings.partial.jsonl, so a run stopped by
 * the free-tier quota continues where it left off. When all chunks are done it writes
 * data/index/vectors.bin (normalised Float32, chunk order) and data/index/vector-ids.json.
 *
 * Usage: npm run ingest:embed   (needs GEMINI_API_KEY in .env.local)
 */
import fs from "node:fs";
import path from "node:path";
import type { Chunk } from "../../src/lib/syllabus/types";
import { EMBED_DIMS, QuotaExhaustedError, gemini, models, quotaName, withRetry } from "../../src/lib/gemini/client";
import { CHUNKS_FILE, INDEX_DIR } from "./paths";

const PARTIAL = path.join(INDEX_DIR, "embeddings.partial.jsonl");
export const VECTORS_FILE = path.join(INDEX_DIR, "vectors.bin");
export const VECTOR_IDS_FILE = path.join(INDEX_DIR, "vector-ids.json");
const BATCH = Number(process.env.EMBED_BATCH ?? 50);
const MAX_CHARS = 3000;

/** The text we embed for a chunk: where it is in the book, then its own text (without overlap). */
export function embedText(c: Pick<Chunk, "book_title" | "chapter_title" | "section" | "text" | "overlap_chars">): string {
  const where = [c.book_title, c.chapter_title, c.section].filter(Boolean).join(" — ");
  return `${where}\n${c.text.slice(c.overlap_chars)}`.slice(0, MAX_CHARS);
}

export function normalise(v: number[]): Float32Array {
  const out = new Float32Array(v.length);
  const n = Math.hypot(...v) || 1;
  for (let i = 0; i < v.length; i++) out[i] = v[i] / n;
  return out;
}

function toB64(v: Float32Array) {
  return Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString("base64");
}

function fromB64(s: string) {
  const b = Buffer.from(s, "base64");
  return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
}

async function main() {
  const chunks: Chunk[] = fs.readFileSync(CHUNKS_FILE, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  fs.mkdirSync(INDEX_DIR, { recursive: true });
  const done = new Map<string, string>();
  if (fs.existsSync(PARTIAL)) {
    for (const line of fs.readFileSync(PARTIAL, "utf8").split("\n")) {
      if (!line.trim()) continue;
      const { id, v } = JSON.parse(line);
      done.set(id, v);
    }
  }
  const todo = chunks.filter((c) => !done.has(c.id));
  console.log(`${chunks.length} chunks, ${done.size} already embedded, ${todo.length} to go (model ${models.embed}, batch ${BATCH})`);

  const out = fs.createWriteStream(PARTIAL, { flags: "a" });
  const t0 = Date.now();
  let n = 0;
  try {
    for (let i = 0; i < todo.length; i += BATCH) {
      const batch = todo.slice(i, i + BATCH);
      const res = await withRetry(
        () =>
          gemini().models.embedContent({
            model: models.embed,
            contents: batch.map(embedText),
            config: { taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: EMBED_DIMS },
          }),
        { retries: 10, onRetry: (a, d, s, e) => console.log(`  retry ${a} after ${Math.round(d / 1000)}s (HTTP ${s}${quotaName(e) ? `, ${quotaName(e)}` : ""})`) },
      );
      const embs = res.embeddings ?? [];
      if (embs.length !== batch.length) throw new Error(`Expected ${batch.length} embeddings, got ${embs.length}`);
      batch.forEach((c, k) => {
        const v = toB64(normalise(embs[k].values ?? []));
        done.set(c.id, v);
        out.write(JSON.stringify({ id: c.id, v }) + "\n");
      });
      n += batch.length;
      if ((i / BATCH) % 10 === 0 || n === todo.length) {
        const rate = n / ((Date.now() - t0) / 60000);
        const eta = rate > 0 ? Math.round((todo.length - n) / rate) : 0;
        console.log(`  ${done.size}/${chunks.length} (${rate.toFixed(0)}/min, ~${eta} min left)`);
      }
    }
  } catch (err) {
    await new Promise<void>((r) => out.end(r));
    if (err instanceof QuotaExhaustedError) {
      console.error(`Daily quota used up after ${done.size}/${chunks.length}. Run again later to continue.`);
      process.exit(2);
    }
    throw err;
  }
  await new Promise<void>((r) => out.end(r));

  // All done: write the dense matrix in chunk order.
  const buf = Buffer.alloc(chunks.length * EMBED_DIMS * 4);
  chunks.forEach((c, row) => {
    const v = fromB64(done.get(c.id)!);
    Buffer.from(v.buffer, v.byteOffset, v.byteLength).copy(buf, row * EMBED_DIMS * 4);
  });
  fs.writeFileSync(VECTORS_FILE, buf);
  fs.writeFileSync(VECTOR_IDS_FILE, JSON.stringify({ model: models.embed, dims: EMBED_DIMS, ids: chunks.map((c) => c.id) }));
  console.log(`Wrote ${chunks.length} vectors → ${VECTORS_FILE}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
