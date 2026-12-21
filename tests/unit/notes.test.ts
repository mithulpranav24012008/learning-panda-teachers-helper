import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ptc-notes-test-"));
process.env.APP_DATA_DIR = tmp;

const { createTeacherSession } = await import("@/lib/auth/session");
const { audioType, createNote, deleteNote, getNote, listNotes, looksLikeAudio, noteAudio, updateNote, NOTE_LIMITS } = await import("@/lib/notes");

const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, ...new Array(60).fill(1)]);

describe("notes", () => {
  it("saves typed, dictated and voice notes for their owner only", () => {
    const a = createTeacherSession("Mrs. Rao", "device-aaaaaaaaaaaaaaaaaaaa");
    const b = createTeacherSession("Mr. Sen", "device-bbbbbbbbbbbbbbbbbbbb");
    const typed = createNote(a.id, { kind: "typed", title: "Electricity", body: "Torch puzzle first.\r\n\n\n\n\nThen Ohm's law." });
    const voice = createNote(a.id, { kind: "voice", title: "Reminder", audio: { bytes: webm, type: "audio/webm", duration_s: 12.4 } });
    createNote(a.id, { kind: "dictated", body: "प्रकाश का अपवर्तन" });

    expect(typed.body).toBe("Torch puzzle first.\n\n\nThen Ohm's law.");
    expect(voice).toMatchObject({ kind: "voice", has_audio: true, duration_s: 12 });
    expect(listNotes(a.id)).toHaveLength(3);
    expect(listNotes(a.id, "ohm")).toHaveLength(1);
    expect(listNotes(a.id, "100%")).toHaveLength(0); // LIKE wildcards are escaped
    expect(noteAudio(a.id, voice.id)?.type).toBe("audio/webm");

    // Another teacher can't see, change, play or delete them.
    expect(listNotes(b.id)).toHaveLength(0);
    expect(getNote(b.id, typed.id)).toBeNull();
    expect(updateNote(b.id, typed.id, { body: "x" })).toBeNull();
    expect(noteAudio(b.id, voice.id)).toBeNull();
    expect(deleteNote(b.id, typed.id)).toBe(false);

    expect(updateNote(a.id, typed.id, { body: "Changed" })?.body).toBe("Changed");
    expect(deleteNote(a.id, voice.id)).toBe(true);
    expect(listNotes(a.id)).toHaveLength(2);
  });

  it("caps lengths", () => {
    const t = createTeacherSession("Ms. Iyer", "device-cccccccccccccccccccc");
    const n = createNote(t.id, { kind: "typed", title: "t".repeat(500), body: "b".repeat(NOTE_LIMITS.body + 10) });
    expect(n.title).toHaveLength(NOTE_LIMITS.title);
    expect(n.body).toHaveLength(NOTE_LIMITS.body);
  });

  it("accepts only real recordings", () => {
    expect(audioType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(audioType("audio/mp4")).toBe("audio/mp4");
    expect(audioType("text/html")).toBeNull();
    expect(looksLikeAudio(webm, "audio/webm")).toBe(true);
    expect(looksLikeAudio(new TextEncoder().encode("<html><script>alert(1)</script></html>"), "audio/webm")).toBe(false);
    expect(looksLikeAudio(new Uint8Array([0, 0, 0, 0x20, ...new TextEncoder().encode("ftypM4A "), 0, 0]), "audio/mp4")).toBe(true);
  });
});

describe("note dates", () => {
  it("prints the same India-time text everywhere", async () => {
    const { when } = await import("@/components/notes-board");
    expect(when("2026-12-21 15:04:37")).toBe("21 Dec 2026, 20:34");
    expect(when("2026-12-31 19:00:00")).toBe("1 Jan 2027, 00:30");
  });
});
