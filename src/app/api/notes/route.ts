import { connection } from "next/server";
import { z } from "zod";
import { sessionFromRequest } from "@/lib/auth/session";
import { crossSiteBlocked } from "@/lib/api/same-origin";
import { clientKey, rateLimit } from "@/lib/api/rate-limit";
import { NOTE_LIMITS, audioType, countNotes, createNote, listNotes, looksLikeAudio } from "@/lib/notes";

const TextNote = z
  .object({
    kind: z.enum(["typed", "dictated"]),
    title: z.string().max(NOTE_LIMITS.title).optional(),
    body: z.string().min(1, "Write something first.").max(NOTE_LIMITS.body, `Keep a note under ${NOTE_LIMITS.body.toLocaleString("en-IN")} characters.`),
  })
  .strict();

const json = (status: number, error: string, message: string) => Response.json({ error, message }, { status });

/** GET /api/notes?q= — the teacher's notes, newest first (no audio; see /api/notes/:id/audio). */
export async function GET(request: Request) {
  await connection();
  const s = sessionFromRequest(request);
  if (!s) return json(401, "unauthorized", "Please sign in.");
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 100);
  return Response.json({ notes: await listNotes(s.id, q) });
}

/**
 * POST /api/notes — save a note.
 * JSON { kind: "typed" | "dictated", title?, body } for text, or multipart form data
 * (audio: the recording, duration_s, title?, body?) for a voice note.
 */
export async function POST(request: Request) {
  await connection();
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = sessionFromRequest(request);
  if (!s) return json(401, "unauthorized", "Please sign in.");
  const limit = rateLimit(`notes:${s.id}:${clientKey(request.headers)}`, 30, 60_000);
  if (!limit.ok) return json(429, "too_many_requests", `Too many notes at once. Try again in ${limit.retryAfterS} seconds.`);
  if (await countNotes(s.id) >= NOTE_LIMITS.perTeacher) return json(400, "too_many_notes", `You have ${NOTE_LIMITS.perTeacher} notes. Delete some before adding more.`);

  const type = request.headers.get("content-type") ?? "";
  if (type.startsWith("multipart/form-data")) {
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > NOTE_LIMITS.audioBytes + 64 * 1024) return json(413, "too_large", "That recording is too long. Keep voice notes under 5 minutes.");
    const form = await request.formData().catch(() => null);
    const file = form?.get("audio");
    if (!form || !(file instanceof File)) return json(400, "bad_request", "No recording was sent.");
    const kind = audioType(file.type);
    if (!kind) return json(415, "unsupported_audio", "This browser recorded in a format we can't store.");
    if (file.size === 0) return json(400, "bad_request", "The recording is empty.");
    if (file.size > NOTE_LIMITS.audioBytes) return json(413, "too_large", "That recording is too long. Keep voice notes under 5 minutes.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!looksLikeAudio(bytes, kind)) return json(415, "unsupported_audio", "That file is not a recording.");
    const duration = Number(form.get("duration_s"));
    const title = String(form.get("title") ?? "").slice(0, NOTE_LIMITS.title);
    const body = String(form.get("body") ?? "").slice(0, NOTE_LIMITS.body);
    const note = await createNote(s.id, { kind: "voice", title, body, audio: { bytes, type: kind, duration_s: Number.isFinite(duration) ? duration : 0 } });
    return Response.json({ note }, { status: 201 });
  }

  const parsed = TextNote.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(400, "bad_request", parsed.error.issues[0]?.message ?? "That note could not be saved.");
  if (!parsed.data.body.trim()) return json(400, "bad_request", "Write something first.");
  return Response.json({ note: await createNote(s.id, parsed.data) }, { status: 201 });
}
