import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SESSION_COOKIE, decodeSession, type Session } from "./session";

/** The signed-in teacher in a Server Component, or null. */
export async function currentTeacher(): Promise<Session | null> {
  // Sessions depend on the request (cookie, current time), so never evaluate them while pre-rendering.
  await connection();
  const store = await cookies();
  return decodeSession(store.get(SESSION_COOKIE)?.value);
}

/** The signed-in teacher, or a redirect to the sign-in page. */
export async function requireTeacher(): Promise<Session> {
  const s = await currentTeacher();
  if (!s) redirect("/sign-in");
  return s;
}
