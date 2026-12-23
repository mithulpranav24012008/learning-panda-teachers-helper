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
  const profile = await getProfile(teacher.id);
  return (
    <PageShell lang={await teacherLang(teacher.id)} teacher={teacher.name} title="Test generator" titleHi="परीक्षा निर्माता" introHi="अध्याय, कुल अंक और प्रश्नों के प्रकार चुनें। आपको CBSE पैटर्न का प्रश्नपत्र मिलेगा जिसके अंक हमेशा सही जुड़ते हैं, NCERT पृष्ठों से जाँची गई उत्तर कुंजी और अंक योजना, और ब्लूप्रिंट।" intro="Pick chapters, total marks and the kinds of question. You get a question paper in the CBSE pattern whose marks always add up, with an answer key and marking scheme checked against the NCERT pages, and a blueprint.">
      <TestGenerator groups={await teacherChapterGroups(teacher.id)} defaultLanguage={profile?.language === "hi" || profile?.language === "ta" ? profile.language : "en"} />
    </PageShell>
  );
}
