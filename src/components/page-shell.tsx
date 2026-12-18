import type { ReactNode } from "react";
import { BrandMark, SiteNav } from "./site-nav";

/** Header, content and footer for the pages around the workspace (syllabus, history, about). */
export function PageShell({ teacher, title, intro, children }: { teacher?: string | null; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="z-20 border-b border-line bg-surface/90 backdrop-blur print:hidden sm:sticky sm:top-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandMark />
          <SiteNav teacher={teacher} />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold">{title}</h1>
          {intro && <div className="mt-2 max-w-prose text-muted">{intro}</div>}
        </div>
        {children}
      </main>
      <footer className="border-t border-line px-4 py-4 text-center text-xs text-muted print:hidden">
        Unofficial entry to the LearningPanda National AI Agents Hackathon 2026 · Team Render Nest
      </footer>
    </div>
  );
}
