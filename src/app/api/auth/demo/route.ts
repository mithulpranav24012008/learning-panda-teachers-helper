import { cookies } from "next/headers";
import { z } from "zod";
import { clientKey, rateLimit } from "@/lib/api/rate-limit";
import { crossSiteBlocked } from "@/lib/api/same-origin";
import { LANG_COOKIE, getProfile, saveProfile } from "@/lib/profile";
import {
  DEVICE_COOKIE,
  SESSION_COOKIE,
  cookieOptions,
  createTeacherSession,
  deviceCookieOptions,
  encodeSession,
  newDeviceId,
  validDeviceId,
} from "@/lib/auth/session";

const Body = z.object({ name: z.string().max(60).optional(), language: z.enum(["en", "hi", "ta", "both"]).optional() }).strict();

/** POST /api/auth/demo — sign in as a demo teacher (for local use and judges). Disabled when DEMO_LOGIN=false. */
export async function POST(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  if (process.env.DEMO_LOGIN === "false") {
    return Response.json({ error: "disabled", message: "Demo sign-in is turned off on this server." }, { status: 403 });
  }
  const limit = rateLimit(`signin:${clientKey(request.headers)}`, 10, 60_000);
  if (!limit.ok) {
    return Response.json({ error: "too_many_requests", message: `Too many sign-in attempts. Try again in ${limit.retryAfterS} seconds.` }, { status: 429 });
  }
  const parsed = Body.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "bad_request", message: "Name must be under 60 characters." }, { status: 400 });

  const store = await cookies();
  let device = store.get(DEVICE_COOKIE)?.value;
  if (!validDeviceId(device)) {
    device = newDeviceId();
    store.set(DEVICE_COOKIE, device, deviceCookieOptions);
  }
  const session = await createTeacherSession(parsed.data.name ?? "", device);
  store.set(SESSION_COOKIE, encodeSession(session), cookieOptions);
  // The language picked on the sign-in page: a returning teacher's profile takes it at once; a new teacher
  // sees it already chosen on the first-sign-in question.
  const language = parsed.data.language;
  if (language) {
    const profile = await getProfile(session.id);
    if (profile) await saveProfile(session.id, { ...profile, language });
    else store.set(LANG_COOKIE, language, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 86_400 });
  }
  return Response.json({ ok: true, name: session.name });
}
