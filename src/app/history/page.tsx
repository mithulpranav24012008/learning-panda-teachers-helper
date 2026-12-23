import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { listKits } from "@/lib/history";
import { PageShell } from "@/components/page-shell";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "History · Panda Teacher Companion" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const LANG_LABEL: Record<string, string> = { en: "English", hi: "हिन्दी", ta: "தமிழ்", both: "English + हिन्दी" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/** The teacher's saved kits, newest first, with a search box. */
export default async function HistoryPage({ searchParams }: { searchParams: SearchParams }) {
  const teacher = await requireTeacher("/history");
  await connection();
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").slice(0, 100);
  const items = await listKits(teacher.id, q);

  return (
    <PageShell lang={await teacherLang(teacher.id)} teacher={teacher.name} title="History" titleHi="इतिहास" introHi="आपकी बनाई हर टीचिंग किट यहाँ सहेजी जाती है, ताकि आप उसे कक्षा में फिर खोल सकें।" intro="Every teaching kit you make is saved here, so you can open it again in class.">
      <form role="search" className="flex flex-wrap gap-2">
        <label htmlFor="history-search" className="sr-only">Search your kits</label>
        <input
          id="history-search"
          name="q"
          defaultValue={q}
          placeholder="Search by topic, question or chapter"
          className="min-w-0 flex-1 rounded-pill border border-line bg-card px-4 py-2.5"
        />
        <button type="submit" className="rounded-pill border border-line bg-card px-5 py-2.5 font-semibold hover:border-brand">Search</button>
      </form>

      {items.length === 0 ? (
        <div className="rounded-card border border-card-border bg-card p-6 text-center shadow-card">
          <p className="font-semibold text-ink">{q ? `No saved kits match "${q}".` : "No kits yet."}</p>
          <p className="mt-1 text-muted">{q ? "Try another word." : "Make your first teaching kit in the workspace."}</p>
          <Link href="/" className="mt-4 inline-block rounded-pill bg-brand px-5 py-2 font-semibold text-on-brand">Open the workspace</Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((k) => (
            <li key={k.id}>
              <Link href={`/history/${k.id}`} className="flex flex-col gap-1 rounded-card border border-card-border bg-card p-4 shadow-card hover:border-brand sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0">
                  <span className="block font-display text-lg font-bold text-ink">{k.topic}</span>
                  <span className="block truncate text-sm text-muted">“{k.query}”</span>
                </span>
                <span className="shrink-0 text-sm text-muted sm:text-right">
                  {k.class ? `Class ${k.class} · ` : ""}
                  {k.subject ?? ""}
                  <span className="block">
                    {LANG_LABEL[k.language] ?? k.language} · {new Date(`${k.created_at}Z`).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
