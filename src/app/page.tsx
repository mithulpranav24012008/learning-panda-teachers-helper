import { requireTeacher } from "@/lib/auth/current";
import { Workspace, type WorkspaceInitial } from "@/components/workspace";
import { getProfile } from "@/lib/profile";
import { profileDefaults, subjectsFor } from "@/lib/profile-schema";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/** The teaching workspace. Links from the syllabus and history pages can pre-fill it: /?class=10&subject=Science&chapter=jesc1:9 */
export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const teacher = await requireTeacher("/");
  const sp = await searchParams;
  // Links (syllabus, history) can set class, subject and chapter; otherwise start from what the teacher teaches.
  const profile = await getProfile(teacher.id);
  const d = profileDefaults(profile);
  const cls = one(sp.class) === "12" ? 12 : one(sp.class) === "10" ? 10 : d.cls;
  const chapter = /^[a-z]{4,5}\d:\d{1,2}$/.test(one(sp.chapter)) ? one(sp.chapter) : "";
  const lang = one(sp.lang);
  const initial: WorkspaceInitial = {
    cls,
    subject: one(sp.subject) ? one(sp.subject).slice(0, 60) : one(sp.class) ? (subjectsFor(profile, cls).length === 1 ? subjectsFor(profile, cls)[0] : "") : d.subject,
    chapterKey: chapter,
    query: one(sp.q).slice(0, 500),
    language: lang === "hi" ? "hi" : lang === "both" ? "both" : lang === "en" ? "en" : d.language,
    mySubjects: { "10": subjectsFor(profile, 10), "12": subjectsFor(profile, 12) },
  };
  return <Workspace teacher={teacher.name} initial={initial} />;
}
