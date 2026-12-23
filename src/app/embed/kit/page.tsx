import type { Metadata } from "next";
import { connection } from "next/server";
import { encodeSession } from "@/lib/auth/session";
import { consumeLpToken, lpConfig, sessionForLpUser } from "@/lib/integration/learningpanda";
import { EmbedExpired } from "@/components/embed-expired";
import { EmbedShell } from "@/components/embed-shell";
import { Workspace, type WorkspaceInitial } from "@/components/workspace";
import { getProfile } from "@/lib/profile";
import { profileDefaults, subjectsFor } from "@/lib/profile-schema";

export const metadata: Metadata = { title: "Teaching kit · Panda Teacher Companion", robots: { index: false } };

/** Reads a one-time token from the URL, so this route renders per request. */
export const instant = false;

/**
 * /embed/kit?token=<LearningPanda token>[&class=10&subject=Science&q=…&lang=hi]
 * The teaching-kit workspace for an iframe on LearningPanda: no header, footer or sign-in of its own.
 */
export default async function EmbedKit({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  const sp = await searchParams;
  const result = await consumeLpToken(sp.token);
  if (!result.ok) return <EmbedExpired reason={result.error} />;
  const session = await sessionForLpUser(result.claims.sub, result.claims.name);
  // LearningPanda can pass class, subject and language; otherwise start from what the teacher teaches.
  const profile = await getProfile(session.id);
  const d = profileDefaults(profile);
  const cls = sp.class === "12" ? 12 : sp.class === "10" ? 10 : d.cls;
  const initial: WorkspaceInitial = {
    cls,
    subject: sp.subject ? sp.subject.slice(0, 60) : sp.class ? (subjectsFor(profile, cls).length === 1 ? subjectsFor(profile, cls)[0] : "") : d.subject,
    chapterKey: sp.chapter && /^[a-z]{4,5}\d:\d{1,2}$/.test(sp.chapter) ? sp.chapter : "",
    query: sp.q?.slice(0, 500) ?? "",
    language: sp.lang === "hi" ? "hi" : sp.lang === "both" ? "both" : sp.lang === "en" ? "en" : d.language,
    mySubjects: { "10": subjectsFor(profile, 10), "12": subjectsFor(profile, 12) },
  };
  return (
    <EmbedShell session={encodeSession(session)} origins={lpConfig().embedOrigins} page="kit">
      <Workspace teacher={session.name} initial={initial} embedded />
    </EmbedShell>
  );
}
