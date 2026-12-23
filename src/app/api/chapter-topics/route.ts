import { connection } from "next/server";
import { sessionFromRequest } from "@/lib/auth/session";
import { chapterTopics } from "@/lib/syllabus/topics";

/** GET /api/chapter-topics?chapter=jesc1:11 — the numbered topics of a chapter (id and title). */
export async function GET(request: Request) {
  await connection();
  if (!sessionFromRequest(request)) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  const key = new URL(request.url).searchParams.get("chapter") ?? "";
  if (!/^[a-z]{4,5}\d:\d{1,2}$/.test(key)) return Response.json({ error: "bad_request", message: "chapter must look like jesc1:11" }, { status: 400 });
  return Response.json({ chapter: key, topics: (await chapterTopics(key)).map(({ id, title }) => ({ id, title })) });
}
