import { connection } from "next/server";
import { runPlanner } from "@/agent/planner";
import { PlanRequestBody } from "@/lib/api/schemas";
import { rateLimit } from "@/lib/api/rate-limit";
import { crossSiteBlocked } from "@/lib/api/same-origin";
import { QuotaExhaustedError } from "@/lib/gemini/client";
import { sessionFromRequest } from "@/lib/auth/session";
import { savePlan } from "@/lib/history";

/** POST /api/plan — plan a whole class session. Body: { topics, minutes, cls, subject?, language }. */
export async function POST(request: Request) {
  await connection();
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const requestId = crypto.randomUUID().slice(0, 8);
  const t0 = Date.now();

  const session = sessionFromRequest(request);
  if (!session) return Response.json({ error: "unauthorized", message: "Please sign in as a teacher." }, { status: 401 });

  // Shares the per-teacher budget with /api/query.
  const limit = rateLimit(session.id, Number(process.env.RATE_LIMIT_PER_MIN ?? 12), 60_000);
  if (!limit.ok) {
    return Response.json(
      { error: "too_many_requests", message: `Too many requests in a minute. Try again in ${limit.retryAfterS} seconds.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterS) } },
    );
  }

  const parsed = PlanRequestBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request", message: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });

  try {
    const res = await runPlanner(parsed.data);
    const historyId = res.kind === "plan" ? await savePlan(session.id, res) : null;
    console.log(`[plan ${requestId}] ${res.kind} in ${Date.now() - t0} ms`);
    return Response.json(historyId ? { ...res, history_id: historyId } : res, { headers: { "X-Request-Id": requestId } });
  } catch (err) {
    if (err instanceof QuotaExhaustedError) {
      return Response.json({ error: "quota", message: "The AI service has reached today's free limit. Please try again tomorrow." }, { status: 503 });
    }
    console.error(`[plan ${requestId}] failed: ${(err as Error)?.message?.slice(0, 200)}`);
    return Response.json({ error: "busy", message: "The AI service is busy right now. Please try again in a minute." }, { status: 503 });
  }
}
