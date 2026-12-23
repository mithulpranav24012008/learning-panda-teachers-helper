import { connection } from "next/server";
import { runHomework } from "@/agent/assess";
import { HomeworkRequestBody } from "@/lib/api/schemas";
import { rateLimit } from "@/lib/api/rate-limit";
import { crossSiteBlocked } from "@/lib/api/same-origin";
import { QuotaExhaustedError } from "@/lib/gemini/client";
import { sessionFromRequest } from "@/lib/auth/session";
import { saveAssessment } from "@/lib/history";

/** POST /api/homework — make a homework for the chosen chapters (saved to the teacher's history). */
export async function POST(request: Request) {
  await connection();
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const session = sessionFromRequest(request);
  if (!session) return Response.json({ error: "unauthorized", message: "Please sign in as a teacher." }, { status: 401 });
  const limit = rateLimit(session.id, Number(process.env.RATE_LIMIT_PER_MIN ?? 12), 60_000);
  if (!limit.ok) return Response.json({ error: "too_many_requests", message: `Too many requests in a minute. Try again in ${limit.retryAfterS} seconds.` }, { status: 429, headers: { "Retry-After": String(limit.retryAfterS) } });
  const parsed = HomeworkRequestBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request", message: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  try {
    const res = await runHomework(parsed.data);
    const historyId = res.kind === "homework" ? await saveAssessment(session.id, res) : null;
    return Response.json(historyId ? { ...res, history_id: historyId } : res);
  } catch (err) {
    if (err instanceof QuotaExhaustedError) return Response.json({ error: "quota", message: "The AI service has reached today's free limit. Please try again tomorrow." }, { status: 503 });
    console.error(`[homework] failed: ${(err as Error)?.message?.slice(0, 200)}`);
    return Response.json({ error: "busy", message: "The AI service is busy right now. Please try again in a minute." }, { status: 503 });
  }
}
