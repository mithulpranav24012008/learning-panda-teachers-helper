import { pick, type UiLang } from "@/lib/ui-text";
import Link from "next/link";

const LINKS = [
  { href: "/", en: "Workspace", hi: "कार्यक्षेत्र" },
  { href: "/plan", en: "Planner", hi: "कक्षा योजना" },
  { href: "/homework", en: "Homework generator", hi: "गृहकार्य निर्माता" },
  { href: "/test", en: "Test generator", hi: "परीक्षा निर्माता" },
  { href: "/syllabus", en: "Syllabus", hi: "पाठ्यक्रम" },
  { href: "/history", en: "History", hi: "इतिहास" },
  { href: "/notes", en: "Notes", hi: "नोट्स" },
  { href: "/about", en: "About", hi: "परिचय" },
];

/** Dark footer in the learningpanda.ai pattern: brand and tagline, links, and the unofficial-entry line. */
export function SiteFooter({ lang = "en" }: { lang?: UiLang }) {
  return (
    <footer className="mt-12 bg-footer text-white/70 print:hidden">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-12 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="max-w-sm">
          <p className="font-display text-lg font-extrabold tracking-tight text-white">Panda Teacher Companion</p>
          <p className="mt-2 text-sm">
            {pick(lang, "Teaching kits grounded in the NCERT textbooks. CBSE Class 10 and 12, in English, Hindi and Tamil.", "शिक्षकों के लिए शिक्षण किट, NCERT की किताबों पर आधारित। CBSE कक्षा 10 और 12, अंग्रेज़ी, हिन्दी और तमिल में।")}
          </p>
        </div>
        <nav aria-label={pick(lang, "Footer", "फ़ुटर")} className="flex flex-wrap gap-2 text-sm">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-pill bg-white/10 px-4 py-2 font-semibold text-white no-underline hover:bg-white/20">
              {pick(lang, l.en, l.hi)}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs sm:px-6">
          {pick(lang, "Unofficial entry to the LearningPanda National AI Agents Hackathon 2026 · Team Render Nest", "LearningPanda National AI Agents Hackathon 2026 की अनौपचारिक प्रविष्टि · Team Render Nest")}
        </p>
      </div>
    </footer>
  );
}
