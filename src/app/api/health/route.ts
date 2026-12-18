import fs from "node:fs";
import path from "node:path";
import { connection } from "next/server";
import { indexDir, searchDb } from "@/lib/search/db";
import { models } from "@/lib/gemini/client";
import { LOCAL_EMBED_MODEL } from "@/lib/search/local-embed";

/** GET /api/health — index status and model configuration (no secrets). */
export async function GET() {
  await connection();
  const dir = indexDir();
  let chunks = 0;
  let indexOk = false;
  try {
    chunks = (searchDb().prepare("SELECT COUNT(*) AS n FROM chunks").get() as { n: number }).n;
    indexOk = chunks > 0;
  } catch {
    /* index missing */
  }
  const vectors = fs.existsSync(path.join(dir, "vectors.bin"));
  return Response.json(
    {
      ok: indexOk && Boolean(process.env.GEMINI_API_KEY),
      index: { keyword: indexOk, chunks, vectors },
      models: { generate: models.generate, fast: models.fast, embeddings: `${LOCAL_EMBED_MODEL} (local)` },
      gemini_key_set: Boolean(process.env.GEMINI_API_KEY),
    },
    { status: indexOk ? 200 : 503 },
  );
}
