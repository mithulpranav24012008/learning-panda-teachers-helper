import { connection } from "next/server";
import { sessionFromRequest } from "@/lib/auth/session";
import { crossSiteBlocked } from "@/lib/api/same-origin";
import { deleteKit, getKit } from "@/lib/history";

/** GET /api/history/:id — one saved kit (only the owner's). */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const s = sessionFromRequest(request);
  if (!s) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  const kit = await getKit(s.id, id);
  return kit ? Response.json(kit) : Response.json({ error: "not_found", message: "This kit is not in your history." }, { status: 404 });
}

/** DELETE /api/history/:id — remove a saved kit. */
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = sessionFromRequest(request);
  if (!s) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  return await deleteKit(s.id, id) ? Response.json({ ok: true }) : Response.json({ error: "not_found", message: "This kit is not in your history." }, { status: 404 });
}
