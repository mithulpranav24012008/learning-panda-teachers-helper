import type { Metadata } from "next";
import { connection } from "next/server";
import { encodeSession } from "@/lib/auth/session";
import { consumeLpToken, lpConfig, sessionForLpUser } from "@/lib/integration/learningpanda";
import { EmbedExpired } from "@/components/embed-expired";
import { EmbedShell } from "@/components/embed-shell";
import { Planner } from "@/components/planner";
import { plannerDefaults, teacherChapterGroups } from "@/lib/profile";

export const metadata: Metadata = { title: "Class planner · Panda Teacher Companion", robots: { index: false } };

/** Reads a one-time token from the URL, so this route renders per request. */
export const instant = false;

/** /embed/plan?token=<LearningPanda token> — the class planner for an iframe on LearningPanda. */
export default async function EmbedPlan({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  const sp = await searchParams;
  const result = await consumeLpToken(sp.token);
  if (!result.ok) return <EmbedExpired reason={result.error} />;
  const session = await sessionForLpUser(result.claims.sub, result.claims.name);
  return (
    <EmbedShell session={encodeSession(session)} origins={lpConfig().embedOrigins} page="plan">
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        <h1 className="font-display text-2xl font-extrabold">Class planner</h1>
        <p className="mb-5 mt-1 text-muted">How long is your class, and what will you teach today?</p>
        <Planner defaults={await plannerDefaults(session.id)} groups={await teacherChapterGroups(session.id)} />
      </main>
    </EmbedShell>
  );
}
