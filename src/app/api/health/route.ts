import { connection } from "next/server";
import { one, usesSupabase } from "@/lib/db";
import { models } from "@/lib/gemini/client";
import { LOCAL_EMBED_MODEL } from "@/lib/search/local-embed";
import { hasVectors } from "@/lib/search/vector";

/** GET /api/health — index status and model configuration (no secrets). */
export async function GET() {
  await connection();
  let chunks = 0;
  let indexOk = false;
  try {
    chunks = (await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM chunks"))!.n;
    indexOk = chunks > 0;
  } catch {
    /* index missing */
  }
  const vectors = await hasVectors().catch(() => false);
  return Response.json(
    {
      ok: indexOk && Boolean(process.env.GEMINI_API_KEY),
      index: { keyword: indexOk, chunks, vectors },
      database: usesSupabase() ? "supabase" : "local",
      models: { generate: models.generate, fast: models.fast, embeddings: `${LOCAL_EMBED_MODEL} (local)` },
      gemini_key_set: Boolean(process.env.GEMINI_API_KEY),
    },
    { status: indexOk ? 200 : 503 },
  );
}
