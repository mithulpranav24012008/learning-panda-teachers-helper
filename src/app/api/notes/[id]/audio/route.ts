import { connection } from "next/server";
import { sessionFromRequest } from "@/lib/auth/session";
import { noteAudio } from "@/lib/notes";

/** GET /api/notes/:id/audio — the recording of a voice note (only the owner's). */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const s = sessionFromRequest(request);
  if (!s) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  const audio = /^[0-9a-f-]{36}$/.test(id) ? await noteAudio(s.id, id) : null;
  if (!audio) return Response.json({ error: "not_found", message: "No recording for this note." }, { status: 404 });
  return new Response(new Uint8Array(audio.bytes), {
    headers: {
      "content-type": audio.type,
      "content-length": String(audio.bytes.length),
      "cache-control": "private, no-store",
      "content-disposition": "inline",
      "x-content-type-options": "nosniff",
    },
  });
}
