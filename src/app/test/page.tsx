import type { Metadata } from "next";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { getProfile, teacherChapterGroups } from "@/lib/profile";
import { PageShell } from "@/components/page-shell";
import { TestGenerator } from "@/components/assess-forms";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "Test generator · Panda Teacher Companion" };

/** Reads the session cookie, so this route renders per request. */
export const instant = false;

export default async function Page() {
  const teacher = await requireTeacher("/test");
  await connection();
  const profile = getProfile(teacher.id);
  return (
    <PageShell lang={teacherLang(teacher.id)} teacher={teacher.name} title="Test generator" intro="Pick chapters, total marks and the kinds of question. You get a question paper in the CBSE pattern whose marks always add up, with an answer key and marking scheme checked against the NCERT pages, and a blueprint.">
      <TestGenerator groups={teacherChapterGroups(teacher.id)} defaultLanguage={profile?.language === "hi" || profile?.language === "ta" ? profile.language : "en"} />
    </PageShell>
  );
}
