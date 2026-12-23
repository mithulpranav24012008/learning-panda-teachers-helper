import { connection } from "next/server";
import { z } from "zod";
import { sessionFromRequest } from "@/lib/auth/session";
import { crossSiteBlocked } from "@/lib/api/same-origin";
import { NOTE_LIMITS, deleteNote, updateNote } from "@/lib/notes";

const Patch = z.object({ title: z.string().max(NOTE_LIMITS.title).optional(), body: z.string().max(NOTE_LIMITS.body).optional() }).strict();
const json = (status: number, error: string, message: string) => Response.json({ error, message }, { status });
const validId = (id: string) => /^[0-9a-f-]{36}$/.test(id);

/** PATCH /api/notes/:id — change a note's title or text. */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = sessionFromRequest(request);
  if (!s) return json(401, "unauthorized", "Please sign in.");
  const { id } = await ctx.params;
  const parsed = Patch.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(400, "bad_request", parsed.error.issues[0]?.message ?? "That change could not be saved.");
  const note = validId(id) ? await updateNote(s.id, id, parsed.data) : null;
  return note ? Response.json({ note }) : json(404, "not_found", "This note is not in your notes.");
}

/** DELETE /api/notes/:id — remove a note (and its recording). */
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = sessionFromRequest(request);
  if (!s) return json(401, "unauthorized", "Please sign in.");
  const { id } = await ctx.params;
  return validId(id) && await deleteNote(s.id, id) ? Response.json({ ok: true }) : json(404, "not_found", "This note is not in your notes.");
}
