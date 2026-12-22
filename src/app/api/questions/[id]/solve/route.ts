import { connection } from "next/server";
import { sessionFromRequest } from "@/lib/auth/session";
import { crossSiteBlocked } from "@/lib/api/same-origin";
import { rateLimit } from "@/lib/api/rate-limit";
import { teacherLang } from "@/lib/profile";
import { SolveError, solveQuestion } from "@/lib/questions/solve";
import { getQuestion, readySolution } from "@/lib/questions/store";
import { errorStatus } from "@/lib/gemini/client";

/** POST /api/questions/:id/solve — the step-by-step solution (made and checked once, then saved). */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = sessionFromRequest(request);
  if (!s) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  if (!/^[a-z]{4,5}\d-\d{2}-[xe]\d{3}$/.test(id)) return Response.json({ error: "bad_request", message: "Unknown question." }, { status: 400 });
  const lang = teacherLang(s.id);
  const q = getQuestion(id);
  const cached = q ? readySolution(q, lang) : null;
  if (cached) return Response.json({ solution: cached });
  const limit = rateLimit(`solve:${s.id}`, 20, 10 * 60_000);
  if (!limit.ok) return Response.json({ error: "too_many_requests", message: `Too many new solutions at once. Try again in ${limit.retryAfterS} seconds.` }, { status: 429 });
  try {
    return Response.json({ solution: await solveQuestion(id, lang) });
  } catch (err) {
    if (err instanceof SolveError) return Response.json({ error: "not_solved", message: err.message }, { status: 422 });
    const status = errorStatus(err);
    const message = status === 429 || status === 503 ? "The AI service is busy right now. Please try again in a minute." : "The solution could not be made. Please try again.";
    return Response.json({ error: "failed", message }, { status: 503 });
  }
}
