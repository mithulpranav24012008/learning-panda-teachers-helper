import { connection } from "next/server";
import { sessionFromRequest } from "@/lib/auth/session";
import { listKits } from "@/lib/history";

/** GET /api/history?q= — the signed-in teacher's saved kits, newest first. */
export async function GET(request: Request) {
  await connection();
  const s = sessionFromRequest(request);
  if (!s) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 100);
  return Response.json({ items: await listKits(s.id, q) });
}
