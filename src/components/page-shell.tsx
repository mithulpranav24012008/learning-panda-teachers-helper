import type { ReactNode } from "react";
import { BrandMark, SiteNav } from "./site-nav";
import { SiteFooter } from "./site-footer";

/** Header, content and footer for the pages around the workspace (syllabus, history, about). */
export function PageShell({ teacher, title, intro, children }: { teacher?: string | null; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="z-20 bg-surface/70 backdrop-blur-md print:hidden sm:sticky sm:top-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandMark />
          <SiteNav teacher={teacher} />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{title}</h1>
          {intro && <div className="mt-3 max-w-prose text-lg leading-relaxed text-muted">{intro}</div>}
        </div>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
