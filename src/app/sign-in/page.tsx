import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentTeacher } from "@/lib/auth/current";
import { SignInCard } from "@/components/sign-in-card";

export const metadata: Metadata = { title: "Sign in · Panda Teacher Companion" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function SignInPage() {
  if (await currentTeacher()) redirect("/");
  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-6 px-4 py-12">
      <SignInCard />
      <p className="max-w-md text-center text-xs text-muted">
        Unofficial entry to the LearningPanda National AI Agents Hackathon 2026 · Team Render Nest
      </p>
    </main>
  );
}
