import { connection } from "next/server";
import { one } from "@/lib/db";
import { API_VERSION } from "@/lib/integration/partner";

/** GET /api/v1/health — is the service ready (no key needed, no details). */
export async function GET() {
  await connection();
  let ready = false;
  try {
    ready = (await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM chunks"))!.n > 0 && Boolean(process.env.GEMINI_API_KEY);
  } catch {
    /* index missing */
  }
  return Response.json({ api_version: API_VERSION, status: ready ? "ok" : "not_ready", service: "panda-teacher-companion" }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
