import { connection } from "next/server";
import { runAgent } from "@/agent";
import { QueryRequest } from "@/lib/api/schemas";
import { QuotaExhaustedError } from "@/lib/gemini/client";
import { saveKit } from "@/lib/history";
import { API_VERSION, TeacherRef, apiError, guardPartner, readJson, teacherIdFor } from "@/lib/integration/partner";

const Body = QueryRequest.extend({ teacher: TeacherRef.optional() }).strict();

/**
 * POST /api/v1/kits — make a teaching kit (partner API).
 * Body: the same fields as the app's /api/query ({ query, language?, filters?, previous? }) plus optional
 * teacher { id, name }: the kit is then saved to that LearningPanda teacher's history.
 * Response: { api_version, data: <kit | clarify | refusal>, history_id? }.
 */
export async function POST(request: Request) {
  await connection();
  const blocked = guardPartner(request);
  if (blocked) return blocked;
  const parsed = Body.safeParse(await readJson(request));
  if (!parsed.success) return apiError(400, "bad_request", parsed.error.issues[0]?.message ?? "Invalid request.");
  const { teacher, ...req } = parsed.data;
  try {
    const res = await runAgent(req);
    const teacherId = res.kind === "kit" ? await teacherIdFor(teacher) : null;
    const historyId = teacherId && res.kind === "kit" ? await saveKit(teacherId, req.query, res) : undefined;
    return Response.json({ api_version: API_VERSION, data: res, ...(historyId ? { history_id: historyId } : {}) });
  } catch (err) {
    if (err instanceof QuotaExhaustedError) return apiError(503, "quota", "The AI service has reached today's limit. Try again later.");
    return apiError(503, "busy", "The AI service is busy. Try again in a minute.", { "Retry-After": "60" });
  }
}
