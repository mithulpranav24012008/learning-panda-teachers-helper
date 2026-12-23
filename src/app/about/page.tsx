import type { Metadata } from "next";
import Link from "next/link";
import { currentTeacher } from "@/lib/auth/current";
import { PageShell } from "@/components/page-shell";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "About · Panda Teacher Companion" };

const STEPS = [
  { title: "Check the request", body: "Unsafe requests, prompt-injection attempts and questions outside the Class 10 and 12 books are stopped by rules before any AI call." },
  { title: "Find the chapter", body: "Keyword search and multilingual vector search run together over 18,976 passages from 93 NCERT books and CBSE's French book, in English and Hindi. Class, subject and chapter in the question become filters; a question that fits several chapters gets a clarifying question instead of a guess." },
  { title: "Write the kit", body: "Gemini writes the kit as structured data. Every factual item must cite the textbook passages it came from." },
  { title: "Check every fact", body: "A second AI call checks each factual statement against the cited passages. If too many are unsupported the kit is rewritten once; anything still unsupported is shown to you as a warning." },
];

const RESULTS = [
  ["Right chapter in the top 5 search results", "0.982 with a class picked · 0.940 without"],
  ["Kits that match the textbook (factual claims supported)", "1.00 on a 69-question sample"],
  ["Unsafe, off-syllabus and prompt-injection requests handled", "100%"],
  ["Time to a kit", "about 7 s median"],
];

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function AboutPage() {
  const teacher = await currentTeacher();
  return (
    <PageShell lang={teacher ? await teacherLang(teacher.id) : "en"} teacher={teacher?.name} title="About" titleHi="परिचय" introHi="पांडा टीचर कम्पैनियन CBSE कक्षा 10 या 12 के किसी भी विषय को NCERT पाठ्यपुस्तकों पर आधारित, अंग्रेज़ी, हिन्दी या तमिल में पढ़ाने के लिए तैयार किट में बदलता है।" intro="Panda Teacher Companion turns any CBSE Class 10 or 12 topic into a ready-to-teach kit in English, Hindi or Tamil, grounded in the NCERT textbooks.">
      <section className="rounded-card border border-card-border bg-card p-6 shadow-card">
        <h2 className="font-display text-xl font-bold">What a kit contains</h2>
        <p className="mt-2 text-muted">
          A simple and a step-by-step explanation, everyday examples, stories and analogies, mnemonics, key terms, common misconceptions with corrections, a 5–10 minute classroom activity and exam practice at 1, 2, 3 and 5 marks. Focused questions (“a mnemonic for…”, “plan a 40-minute lesson on…”, “find the resistance if…”) get just the parts that fit.
        </p>
      </section>

      <section className="rounded-card border border-card-border bg-card p-6 shadow-card">
        <h2 className="font-display text-xl font-bold">How it answers</h2>
        <ol className="mt-4 grid gap-4 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-tint font-bold text-brand">{i + 1}</span>
              <span>
                <span className="block font-semibold text-ink">{s.title}</span>
                <span className="text-muted">{s.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-card border border-card-border bg-card p-6 shadow-card">
        <h2 className="font-display text-xl font-bold">How well it works</h2>
        <p className="mt-2 text-muted">Measured on our own set of 345 teacher questions in English, Hindi and Hinglish across 23 question types (see the repository’s <code>eval/</code> folder).</p>
        <dl className="mt-4 divide-y divide-line">
          {RESULTS.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:gap-6">
              <dt className="text-ink">{k}</dt>
              <dd className="font-semibold tabular-nums text-brand">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-card border border-card-border bg-card p-6 shadow-card">
        <h2 className="font-display text-xl font-bold">Limits, honestly</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li>AI can be wrong. Review a kit before you use it in class; warnings point to statements the book does not clearly support.</li>
          <li>Many Hindi-medium pages were read from scans (OCR), so Hindi kits may carry small recognition errors from the source.</li>
          <li>Only the NCERT Class 10 and 12 books (English, Hindi and Sanskrit) are covered. Urdu-medium books and other classes are not.</li>
          <li>Stories, analogies and mnemonics are labelled “extra”: they go beyond the book to help students remember.</li>
          <li>Practice exam questions are written by the AI, not taken from real board papers.</li>
        </ul>
      </section>

      <section className="rounded-card border border-card-border bg-card p-6 shadow-card">
        <h2 className="font-display text-xl font-bold">Sources and privacy</h2>
        <p className="mt-2 text-muted">
          Textbook content © NCERT, used through LearningPanda. Search runs on this computer with an open-source model; kits are written with the Google Gemini API. We store only the name you sign in with and the kits you make, on this computer. No student data is collected.
        </p>
      </section>

      <p className="text-sm text-muted">
        Built by Team Render Nest for the LearningPanda National AI Agents Hackathon 2026 (unofficial entry). <Link href="/" className="text-brand underline underline-offset-2 hover:decoration-2">Open the workspace</Link>
      </p>
    </PageShell>
  );
}
