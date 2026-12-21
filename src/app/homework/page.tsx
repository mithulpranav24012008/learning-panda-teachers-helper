import type { Metadata } from "next";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { getProfile, teacherChapterGroups } from "@/lib/profile";
import { PageShell } from "@/components/page-shell";
import { HomeworkGenerator } from "@/components/assess-forms";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "Homework generator · Panda Teacher Companion" };

/** Reads the session cookie, so this route renders per request. */
export const instant = false;

export default async function Page() {
  const teacher = await requireTeacher("/homework");
  await connection();
  const profile = getProfile(teacher.id);
  return (
    <PageShell lang={teacherLang(teacher.id)} teacher={teacher.name} title="Homework generator" titleHi="गृहकार्य निर्माता" introHi="अध्याय, प्रश्नों की संख्या और उनमें कितने आसान या कठिन हों, चुनें। आपको याद करने वाले प्रश्न, एक वास्तविक जीवन का प्रश्न और एक वैकल्पिक चुनौती वाली गृहकार्य शीट मिलेगी, साथ में NCERT पृष्ठों से जाँची गई उत्तर कुंजी।" intro="Pick chapters, the number of questions and how many are easy or challenging. You get a homework sheet with recall questions, a real-life question and an optional challenge, plus an answer key checked against the NCERT pages.">
      <HomeworkGenerator groups={teacherChapterGroups(teacher.id)} defaultLanguage={profile?.language === "hi" || profile?.language === "ta" ? profile.language : "en"} />
    </PageShell>
  );
}
