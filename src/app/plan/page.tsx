import type { Metadata } from "next";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { loadCatalog } from "@/lib/syllabus/catalog";
import { PageShell } from "@/components/page-shell";
import { Planner } from "@/components/planner";
import { plannerDefaults } from "@/lib/profile";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "Class planner · Panda Teacher Companion" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function PlanPage() {
  const teacher = await requireTeacher("/plan");
  await connection();
  const catalog = loadCatalog();
  const subjects = { "10": catalog["10"].map((s) => s.name), "12": catalog["12"].map((s) => s.name) };
  return (
    <PageShell
      lang={teacherLang(teacher.id)}
      teacher={teacher.name}
      title="Class planner"
      intro="Tell us how long your class is and what you will teach today. You get a minute-by-minute plan that keeps every student listening, taking part and curious, with the facts linked to their NCERT pages."
    >
      <Planner subjects={subjects} defaults={plannerDefaults(teacher.id)} />
    </PageShell>
  );
}
