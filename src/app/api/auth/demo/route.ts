import { cookies } from "next/headers";
import { z } from "zod";
import { SESSION_COOKIE, cookieOptions, createTeacherSession, encodeSession } from "@/lib/auth/session";

const Body = z.object({ name: z.string().max(60).optional() }).strict();

/** POST /api/auth/demo — sign in as a demo teacher (for local use and judges). Disabled when DEMO_LOGIN=false. */
export async function POST(request: Request) {
  if (process.env.DEMO_LOGIN === "false") {
    return Response.json({ error: "disabled", message: "Demo sign-in is turned off on this server." }, { status: 403 });
  }
  const parsed = Body.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "bad_request", message: "Name must be under 60 characters." }, { status: 400 });
  const session = createTeacherSession(parsed.data.name ?? "");
  (await cookies()).set(SESSION_COOKIE, encodeSession(session), cookieOptions);
  return Response.json({ ok: true, name: session.name });
}
