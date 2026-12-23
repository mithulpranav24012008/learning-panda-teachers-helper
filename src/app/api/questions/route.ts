import { connection } from "next/server";
import { sessionFromRequest } from "@/lib/auth/session";
import { teacherChapterGroups, teacherLang } from "@/lib/profile";
import { readySolutions, searchQuestions } from "@/lib/questions/store";

/**
 * GET /api/questions?q=&chapter=&kind=&offset= — book-back questions and worked examples in the teacher's
 * chapters (their subjects, their language's edition), with any saved solution in their language.
 */
export async function GET(request: Request) {
  await connection();
  const s = sessionFromRequest(request);
  if (!s) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  const sp = new URL(request.url).searchParams;
  const mine = (await teacherChapterGroups(s.id)).flatMap((g) => g.chapters.map((c) => c.key));
  const chapter = sp.get("chapter") ?? "";
  const kind = sp.get("kind");
  const lang = await teacherLang(s.id);
  const { items, total } = await searchQuestions({
    q: (sp.get("q") ?? "").slice(0, 120),
    chapters: mine,
    chapter: chapter && mine.includes(chapter) ? chapter : undefined,
    kind: kind === "exercise" || kind === "example" ? kind : undefined,
    offset: Math.max(0, Math.min(5000, Number(sp.get("offset")) || 0)),
    limit: 20,
  });
  const solutions = await readySolutions(items, lang);
  return Response.json({ total, items: items.map((q) => ({ ...q, solution: solutions.get(q.id) ?? null })) });
}
