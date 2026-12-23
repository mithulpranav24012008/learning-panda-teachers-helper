import { connection } from "next/server";
import { loadCatalog } from "@/lib/syllabus/catalog";

/** GET /api/syllabus?class=10 — subjects, books and chapters for a class (both classes if omitted). */
export async function GET(request: Request) {
  await connection();
  const cls = new URL(request.url).searchParams.get("class");
  try {
    const catalog = await loadCatalog();
    if (cls === "10" || cls === "12") return Response.json({ [cls]: catalog[cls] });
    return Response.json(catalog);
  } catch {
    return Response.json({ error: "not_ready", message: "The syllabus index has not been built. Run `npm run ingest`." }, { status: 503 });
  }
}
