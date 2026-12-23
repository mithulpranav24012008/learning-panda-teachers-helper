import type { Metadata } from "next";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { teacherChapterGroups, teacherLang } from "@/lib/profile";
import { readySolutions, searchQuestions } from "@/lib/questions/store";
import { PageShell } from "@/components/page-shell";
import { QuestionBank } from "@/components/question-bank";

export const metadata: Metadata = { title: "Book questions · Panda Teacher Companion" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function QuestionsPage() {
  const teacher = await requireTeacher("/questions");
  await connection();
  const lang = await teacherLang(teacher.id);
  const groups = await teacherChapterGroups(teacher.id);
  const first = await searchQuestions({ chapters: groups.flatMap((g) => g.chapters.map((c) => c.key)), limit: 20 });
  const solutions = await readySolutions(first.items, lang);
  const initial = { total: first.total, items: first.items.map((q) => ({ ...q, solution: solutions.get(q.id) ?? null })) };
  return (
    <PageShell
      lang={lang}
      teacher={teacher.name}
      title="Book questions"
      titleHi="पुस्तक के प्रश्न"
      intro="The exercise questions and worked examples of your chapters, each with its step-by-step answer, checked against the book's own answer where it prints one."
      introHi="आपके अध्यायों के अभ्यास प्रश्न और हल किए गए उदाहरण, हर एक अपने चरणबद्ध उत्तर के साथ, और जहाँ पुस्तक उत्तर देती है वहाँ उससे जाँचा गया।"
    >
      <QuestionBank groups={groups} language={lang} initial={initial} />
    </PageShell>
  );
}
