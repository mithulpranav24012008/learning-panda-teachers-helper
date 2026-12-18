import { requireTeacher } from "@/lib/auth/current";
import { Workspace, type WorkspaceInitial } from "@/components/workspace";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/** The teaching workspace. Links from the syllabus and history pages can pre-fill it: /?class=10&subject=Science&chapter=jesc1:9 */
export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const teacher = await requireTeacher();
  const sp = await searchParams;
  const cls = one(sp.class) === "12" ? 12 : 10;
  const chapter = /^[a-z]{4,5}\d:\d{1,2}$/.test(one(sp.chapter)) ? one(sp.chapter) : "";
  const initial: WorkspaceInitial = {
    cls,
    subject: one(sp.subject).slice(0, 60),
    chapterKey: chapter,
    query: one(sp.q).slice(0, 500),
    language: one(sp.lang) === "hi" ? "hi" : one(sp.lang) === "both" ? "both" : "en",
  };
  return <Workspace teacher={teacher.name} initial={initial} />;
}
