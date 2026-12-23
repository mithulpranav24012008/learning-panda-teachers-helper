import type { Metadata } from "next";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { PageShell } from "@/components/page-shell";
import { Planner } from "@/components/planner";
import { plannerDefaults, teacherLang, teacherChapterGroups } from "@/lib/profile";

export const metadata: Metadata = { title: "Class planner · Panda Teacher Companion" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function PlanPage() {
  const teacher = await requireTeacher("/plan");
  await connection();
  return (
    <PageShell
      lang={await teacherLang(teacher.id)}
      teacher={teacher.name}
      title="Class planner"
      titleHi="कक्षा योजना"
      introHi="बताइए कि आपकी कक्षा कितनी देर की है और आज आप क्या पढ़ाएँगे। आपको मिनट-दर-मिनट योजना मिलेगी जो हर विद्यार्थी को सुनते, भाग लेते और जिज्ञासु बनाए रखती है, और तथ्य उनके NCERT पृष्ठों से जुड़े होते हैं।"
      intro="Tell us how long your class is and what you will teach today. You get a minute-by-minute plan that keeps every student listening, taking part and curious, with the facts linked to their NCERT pages."
    >
      <Planner defaults={await plannerDefaults(teacher.id)} groups={await teacherChapterGroups(teacher.id)} />
    </PageShell>
  );
}
