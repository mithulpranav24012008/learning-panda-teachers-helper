import { NextResponse } from "next/server";
import { SESSION_COOKIE, cookieOptions, encodeSession } from "@/lib/auth/session";
import { consumeLpToken, safeNext, sessionForLpUser } from "@/lib/integration/learningpanda";
import { getProfile } from "@/lib/profile";

/**
 * GET /auth/learningpanda?token=<signed token>&next=/plan — sign-in bridge from LearningPanda.
 * A teacher signed in on LearningPanda clicks "Teacher tools"; LearningPanda signs a one-time token and
 * redirects here. We check it, sign the teacher in (their own history, keyed to their LearningPanda id)
 * and send them on to `next`. Bad, expired or reused tokens go to the sign-in page with a message.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const result = await consumeLpToken(url.searchParams.get("token"));
  if (!result.ok) {
    const to = new URL("/sign-in", url);
    to.searchParams.set("lp_error", result.error);
    return NextResponse.redirect(to, { status: 303 });
  }
  const session = await sessionForLpUser(result.claims.sub, result.claims.name);
  const next = safeNext(url.searchParams.get("next"));
  // First visit: ask what they teach once, then go on.
  const to = await getProfile(session.id) ? next : `/welcome?next=${encodeURIComponent(next)}`;
  const res = NextResponse.redirect(new URL(to, url), { status: 303 });
  res.cookies.set(SESSION_COOKIE, encodeSession(session), cookieOptions);
  // The token was in the URL: do not let it travel on as a referrer.
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
