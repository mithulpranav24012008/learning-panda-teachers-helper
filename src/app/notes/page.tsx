import type { Metadata } from "next";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { listNotes } from "@/lib/notes";
import { teacherLang } from "@/lib/profile";
import { PageShell } from "@/components/page-shell";
import { NotesBoard } from "@/components/notes-board";

export const metadata: Metadata = { title: "Notes · Panda Teacher Companion" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function NotesPage() {
  const teacher = await requireTeacher("/notes");
  await connection();
  const lang = await teacherLang(teacher.id);
  return (
    <PageShell lang={lang} teacher={teacher.name} title="Notes" titleHi="नोट्स" introHi="नोट टाइप करें, बोलकर लिखवाएँ, या वॉइस नोट रिकॉर्ड करें। आपके नोट्स आपके खाते में सहेजे जाते हैं।" intro="Type a note, dictate one, or record a voice note. Your notes are saved to your account.">
      <NotesBoard initial={await listNotes(teacher.id)} language={lang} />
    </PageShell>
  );
}
