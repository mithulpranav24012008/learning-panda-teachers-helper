import { changed, many, one } from "./db";

/**
 * A teacher's notes. Three kinds: typed, dictated (the browser turns speech into text; only the text is
 * stored) and voice (the recorded audio is stored, with an optional title and text). Every query is scoped
 * to the owner, so one teacher can never read or change another's notes.
 */
export type NoteKind = "typed" | "dictated" | "voice";

export interface Note {
  id: string;
  kind: NoteKind;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
  /** Voice notes only: length in seconds and whether audio is stored. */
  duration_s: number | null;
  has_audio: boolean;
}

export const NOTE_LIMITS = {
  title: 120,
  body: 20_000,
  /** Recorded audio, after the browser's compression (about 5 minutes of speech). */
  audioBytes: 10 * 1024 * 1024,
  audioSeconds: 300,
  perTeacher: 500,
} as const;

/** Audio formats browsers record in (MediaRecorder): Chrome/Firefox give webm/ogg, Safari gives mp4. */
export const AUDIO_TYPES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"] as const;

/** "audio/webm;codecs=opus" → "audio/webm", or null when not an accepted audio type. */
export function audioType(contentType: string | null | undefined): (typeof AUDIO_TYPES)[number] | null {
  const base = (contentType ?? "").split(";")[0].trim().toLowerCase();
  return (AUDIO_TYPES as readonly string[]).includes(base) ? (base as (typeof AUDIO_TYPES)[number]) : null;
}

/**
 * Check the first bytes really are that kind of audio (a file's declared type can be anything).
 * webm: EBML header; ogg: "OggS"; mp4: "ftyp" at offset 4; mpeg: ID3 or a frame sync; wav: "RIFF…WAVE".
 */
export function looksLikeAudio(bytes: Uint8Array, type: (typeof AUDIO_TYPES)[number]): boolean {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length < 12) return false;
  switch (type) {
    case "audio/webm":
      return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    case "audio/ogg":
      return ascii(0, 4) === "OggS";
    case "audio/mp4":
      return ascii(4, 8) === "ftyp";
    case "audio/mpeg":
      return ascii(0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
    case "audio/wav":
      return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE";
  }
}

const COLUMNS = "id, kind, title, body, created_at, updated_at, duration_s, (audio IS NOT NULL) AS has_audio";

function row(r: Omit<Note, "has_audio"> & { has_audio: boolean | number }): Note {
  return { ...r, has_audio: Boolean(r.has_audio) };
}

/** Collapse runs of blank lines and trim; keep the teacher's line breaks. */
function clean(text: string, max: number): string {
  return text.replace(/\r\n?/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim().slice(0, max);
}

type NoteRow = Omit<Note, "has_audio"> & { has_audio: boolean };

/** The teacher's notes, newest change first; `q` filters by title or text. */
export async function listNotes(teacherId: string, q = ""): Promise<Note[]> {
  const like = `%${q.trim().replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const rows = await many<NoteRow>(
    `SELECT ${COLUMNS} FROM notes WHERE teacher_id = $1 AND ($2 = '' OR title ILIKE $3 OR body ILIKE $3)
     ORDER BY updated_at DESC, created_at DESC LIMIT 200`,
    [teacherId, q.trim(), like],
  );
  return rows.map(row);
}

export async function getNote(teacherId: string, id: string): Promise<Note | null> {
  const r = await one<NoteRow>(`SELECT ${COLUMNS} FROM notes WHERE teacher_id = $1 AND id = $2`, [teacherId, id]);
  return r ? row(r) : null;
}

export async function countNotes(teacherId: string): Promise<number> {
  return (await one<{ n: number }>("SELECT COUNT(*)::int AS n FROM notes WHERE teacher_id = $1", [teacherId]))!.n;
}

export async function createNote(
  teacherId: string,
  input: { kind: NoteKind; title?: string; body?: string; audio?: { bytes: Uint8Array; type: string; duration_s: number } },
): Promise<Note> {
  const id = crypto.randomUUID();
  await many("INSERT INTO notes (id, teacher_id, kind, title, body, audio, audio_type, duration_s) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)", [
    id,
    teacherId,
    input.kind,
    clean(input.title ?? "", NOTE_LIMITS.title),
    clean(input.body ?? "", NOTE_LIMITS.body),
    input.audio ? Buffer.from(input.audio.bytes) : null,
    input.audio?.type ?? null,
    input.audio ? Math.max(0, Math.min(NOTE_LIMITS.audioSeconds, Math.round(input.audio.duration_s))) : null,
  ]);
  return (await getNote(teacherId, id))!;
}

/** Change a note's title or text (the kind and any audio stay). Returns null if it is not the teacher's. */
export async function updateNote(teacherId: string, id: string, patch: { title?: string; body?: string }): Promise<Note | null> {
  const current = await getNote(teacherId, id);
  if (!current) return null;
  await many("UPDATE notes SET title = $1, body = $2, updated_at = public.utc_now_text() WHERE teacher_id = $3 AND id = $4", [
    patch.title === undefined ? current.title : clean(patch.title, NOTE_LIMITS.title),
    patch.body === undefined ? current.body : clean(patch.body, NOTE_LIMITS.body),
    teacherId,
    id,
  ]);
  return await getNote(teacherId, id);
}

export async function deleteNote(teacherId: string, id: string): Promise<boolean> {
  return (await changed("DELETE FROM notes WHERE teacher_id = $1 AND id = $2 RETURNING 1", [teacherId, id])) > 0;
}

export async function noteAudio(teacherId: string, id: string): Promise<{ bytes: Buffer; type: string } | null> {
  const r = await one<{ audio: Buffer; audio_type: string }>(
    "SELECT audio, audio_type FROM notes WHERE teacher_id = $1 AND id = $2 AND audio IS NOT NULL",
    [teacherId, id],
  );
  return r ? { bytes: Buffer.from(r.audio), type: r.audio_type } : null;
}
