import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentTeacher } from "@/lib/auth/current";
import { SignInCard } from "@/components/sign-in-card";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteFooter } from "@/components/site-footer";
import { BrandMark } from "@/components/site-nav";

export const metadata: Metadata = {
  title: "Sign in · Panda Teacher Companion",
};

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function SignInPage() {
  if (await currentTeacher()) redirect("/");
  return (
    <>
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <BrandMark />
        <ThemeToggle />
      </header>
      <main className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_28rem] lg:py-16">
        <section>
          <span className="chip text-sm text-ink">For teachers · शिक्षकों के लिए</span>
          <h1 className="mt-6 font-display text-4xl font-bold leading-[1.12] sm:text-5xl lg:text-6xl">
            Teaching kits,
            <br />
            <span className="text-gradient">grounded in</span>
            <br />
            the NCERT book.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            Ask for any CBSE Class 10 or 12 topic and get an explanation, examples, an activity, questions with answers and a lesson
            plan. Every fact links to its NCERT page, in English or हिन्दी.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="What it covers">
            <li className="chip">CBSE Class 10 &amp; 12</li>
            <li className="chip chip-green">English · हिन्दी · Hinglish</li>
            <li className="chip chip-gold">Every NCERT textbook</li>
          </ul>
        </section>
        <SignInCard />
      </main>
      <SiteFooter />
    </>
  );
}
