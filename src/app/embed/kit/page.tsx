import type { Metadata } from "next";
import { connection } from "next/server";
import { encodeSession } from "@/lib/auth/session";
import { consumeLpToken, lpConfig, sessionForLpUser } from "@/lib/integration/learningpanda";
import { EmbedExpired } from "@/components/embed-expired";
import { EmbedShell } from "@/components/embed-shell";
import { Workspace, type WorkspaceInitial } from "@/components/workspace";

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
  const result = consumeLpToken(sp.token);
  if (!result.ok) return <EmbedExpired reason={result.error} />;
  const session = sessionForLpUser(result.claims.sub, result.claims.name);
  const initial: WorkspaceInitial = {
    cls: sp.class === "12" ? 12 : 10,
    subject: sp.subject?.slice(0, 60) ?? "",
    chapterKey: sp.chapter && /^[a-z]{4,5}\d:\d{1,2}$/.test(sp.chapter) ? sp.chapter : "",
    query: sp.q?.slice(0, 500) ?? "",
    language: sp.lang === "hi" ? "hi" : sp.lang === "both" ? "both" : "en",
  };
  return (
    <EmbedShell session={encodeSession(session)} origins={lpConfig().embedOrigins} page="kit">
      <Workspace teacher={session.name} initial={initial} embedded />
    </EmbedShell>
  );
}
