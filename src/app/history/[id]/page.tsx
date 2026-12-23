import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { getKit } from "@/lib/history";
import { PageShell } from "@/components/page-shell";
import { SavedKit } from "@/components/saved-kit";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "Saved kit · Panda Teacher Companion" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/** One saved kit, shown exactly as it was generated. */
export default async function SavedKitPage({ params }: { params: Promise<{ id: string }> }) {
  const teacher = await requireTeacher("/history");
  await connection();
  const { id } = await params;
  const kit = await getKit(teacher.id, id);
  if (!kit) notFound();
  const when = new Date(`${kit.created_at}Z`).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  return (
    <PageShell
      lang={await teacherLang(teacher.id)}
      teacher={teacher.name}
      title={{ plan: "Saved class plan", homework: "Saved homework", test: "Saved test" }[kit.response.kind as string] ?? "Saved kit"}
      titleHi={{ plan: "सहेजी गई कक्षा योजना", homework: "सहेजा गया गृहकार्य", test: "सहेजी गई परीक्षा" }[kit.response.kind as string] ?? "सहेजी गई किट"}
      intro={
        <>
          You asked “{kit.query}” on {when}. <Link href="/history" className="text-brand underline underline-offset-2 hover:decoration-2">Back to history</Link>
        </>
      }
    >
      <SavedKit id={kit.id} res={kit.response} rating={kit.rating} query={kit.query} />
    </PageShell>
  );
}
