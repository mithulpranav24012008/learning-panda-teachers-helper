import type { Metadata } from "next";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { getProfile, teacherChapterGroups } from "@/lib/profile";
import { PageShell } from "@/components/page-shell";
import { HomeworkGenerator } from "@/components/assess-forms";

export const metadata: Metadata = { title: "Homework generator · Panda Teacher Companion" };

/** Reads the session cookie, so this route renders per request. */
export const instant = false;

export default async function Page() {
  const teacher = await requireTeacher("/homework");
  await connection();
  const profile = getProfile(teacher.id);
  return (
    <PageShell teacher={teacher.name} title="Homework generator" intro="Pick chapters and how long students should spend at home. You get a homework sheet with recall questions, a real-life question and an optional challenge, plus an answer key checked against the NCERT pages.">
      <HomeworkGenerator groups={teacherChapterGroups(teacher.id)} defaultLanguage={profile?.language === "hi" || profile?.language === "ta" ? profile.language : "en"} />
    </PageShell>
  );
}
