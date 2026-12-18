import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { crossSiteBlocked } from "@/lib/api/same-origin";

/** POST /api/auth/sign-out — clear the session cookie. */
export async function POST(request: Request) {
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  (await cookies()).delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
