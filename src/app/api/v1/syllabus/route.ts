import { connection } from "next/server";
import { loadCatalog } from "@/lib/syllabus/catalog";
import { API_VERSION, apiError, guardPartner } from "@/lib/integration/partner";

/** GET /api/v1/syllabus?class=10 — subjects, books and chapters (partner API). */
export async function GET(request: Request) {
  await connection();
  const blocked = guardPartner(request);
  if (blocked) return blocked;
  const cls = new URL(request.url).searchParams.get("class");
  try {
    const catalog = await loadCatalog();
    return Response.json({ api_version: API_VERSION, data: cls === "10" || cls === "12" ? { [cls]: catalog[cls] } : catalog });
  } catch {
    return apiError(503, "not_ready", "The syllabus index has not been built.");
  }
}
