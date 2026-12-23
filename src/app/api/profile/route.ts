import { connection } from "next/server";
import { crossSiteBlocked } from "@/lib/api/same-origin";
import { sessionFromRequest } from "@/lib/auth/session";
import { getProfile, saveProfile, unknownSubjects } from "@/lib/profile";
import { TeacherProfile } from "@/lib/profile-schema";

/** GET /api/profile — the signed-in teacher's classes, subjects and language (null if not set yet). */
export async function GET(request: Request) {
  await connection();
  const s = sessionFromRequest(request);
  if (!s) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  return Response.json({ profile: await getProfile(s.id) }, { headers: { "Cache-Control": "no-store" } });
}

/** PUT /api/profile — save them. Subjects must exist in the books for that class. */
export async function PUT(request: Request) {
  await connection();
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = sessionFromRequest(request);
  if (!s) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  const parsed = TeacherProfile.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request", message: parsed.error.issues[0]?.message ?? "Invalid profile." }, { status: 400 });
  const unknown = await unknownSubjects(parsed.data);
  if (unknown.length) return Response.json({ error: "bad_request", message: `Not in the books: ${unknown.join(", ")}` }, { status: 400 });
  await saveProfile(s.id, parsed.data);
  return Response.json({ ok: true, profile: await getProfile(s.id) });
}
