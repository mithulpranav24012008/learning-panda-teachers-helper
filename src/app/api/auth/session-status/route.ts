import { sessionFromRequest } from "@/lib/auth/session";

/**
 * GET /api/auth/session-status — the same shape as LearningPanda's own endpoint ({ loggedIn }), so the two
 * apps can check each other's sign-in state the same way. Adds the teacher's display name when signed in.
 */
export function GET(request: Request) {
  const s = sessionFromRequest(request);
  return Response.json(s ? { loggedIn: true, role: s.role, name: s.name } : { loggedIn: false }, { headers: { "Cache-Control": "no-store" } });
}
