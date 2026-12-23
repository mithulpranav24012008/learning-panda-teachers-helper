import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { KitResponse } from "@/agent/types";

// Use a throwaway data folder so tests never touch the real app database.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ptc-test-"));
process.env.APP_DATA_DIR = tmp; // the generated sign-in secret goes here
delete process.env.AUTH_SECRET;

const { createTeacherSession, decodeSession, encodeSession, sessionFromRequest, SESSION_COOKIE } = await import("@/lib/auth/session");
const { deleteKit, getKit, listKits, saveKit } = await import("@/lib/history");
const { rateLimit } = await import("@/lib/api/rate-limit");

const key = Buffer.from("test-secret");
const DEVICE = "device-aaaaaaaaaaaaaaaaaaaa";
const OTHER_DEVICE = "device-bbbbbbbbbbbbbbbbbbbb";

describe("sessions", () => {
  const s = { id: "t1", name: "Mrs. Sharma", role: "teacher" as const, exp: Date.now() + 60_000 };

  it("round-trips a signed session", async () => {
    expect(decodeSession(encodeSession(s, key), key)).toEqual(s);
  });

  it("rejects a tampered payload or signature", async () => {
    const [payload, sig] = encodeSession(s, key).split(".");
    const forged = Buffer.from(JSON.stringify({ ...s, id: "someone-else" })).toString("base64url");
    expect(decodeSession(`${forged}.${sig}`, key)).toBeNull();
    expect(decodeSession(`${payload}.${sig.slice(0, -2)}xx`, key)).toBeNull();
    expect(decodeSession(encodeSession(s, Buffer.from("other-secret")), key)).toBeNull();
  });

  it("rejects expired sessions, junk and empty cookies", async () => {
    expect(decodeSession(encodeSession({ ...s, exp: Date.now() - 1 }, key), key)).toBeNull();
    expect(decodeSession("not-a-session", key)).toBeNull();
    expect(decodeSession(undefined, key)).toBeNull();
  });

  it("generates and keeps a secret when AUTH_SECRET is not set", async () => {
    const session = await createTeacherSession("Secret Test", DEVICE);
    const cookie = encodeSession(session);
    expect(fs.existsSync(path.join(tmp, "auth-secret"))).toBe(true);
    expect(decodeSession(cookie)?.name).toBe("Secret Test");
  });

  it("reads the session from a request's Cookie header", async () => {
    const session = await createTeacherSession("Header Test", DEVICE);
    const req = new Request("http://localhost/api/history", { headers: { cookie: `a=1; ${SESSION_COOKIE}=${encodeURIComponent(encodeSession(session))}` } });
    expect(sessionFromRequest(req)?.id).toBe(session.id);
    expect(sessionFromRequest(new Request("http://localhost/"))).toBeNull();
  });

  it("returns the same teacher when signing in again with the same name", async () => {
    const a = await createTeacherSession("  Mr.   Verma ", DEVICE);
    const b = await createTeacherSession("Mr. Verma", DEVICE);
    expect(a.name).toBe("Mr. Verma");
    expect(b.id).toBe(a.id);
    expect((await createTeacherSession("", DEVICE)).name).toBe("Demo Teacher");
  });

  it("gives the same name in another browser a different teacher", async () => {
    const here = await createTeacherSession("Mrs. Iyer", DEVICE);
    const elsewhere = await createTeacherSession("Mrs. Iyer", OTHER_DEVICE);
    expect(elsewhere.id).not.toBe(here.id);
  });
});

describe("history", () => {
  const res = (topic: string): KitResponse => ({
    kind: "kit",
    intent: "explain",
    kits: { en: { language: "en", topic, in_syllabus: true, grade_note: "", simple_explanation: { text: "x", source_ids: [] } } },
    sources: [{ id: "jesc1-ch09-001", book_code: "jesc1", book_title: "Science", class: 10, subject: "Science", medium: "en", chapter: 9, chapter_title: "Light – Reflection and Refraction", section: null, pages: "1", source_url: "", quality: "ok" }],
    warnings: [],
    meta: { model: "m", ms: 1, retrieval: "hybrid", regenerated: false, grounding: {} },
  });

  let owner: string;
  let other: string;
  beforeAll(async () => {
    owner = (await createTeacherSession("History Owner", DEVICE)).id;
    other = (await createTeacherSession("Someone Else", DEVICE)).id;
  });

  it("saves and lists kits newest first, only for their owner", async () => {
    await saveKit(owner, "Explain refraction", res("Refraction of light"));
    await saveKit(owner, "Ohm's law", res("Ohm's law"));
    const items = await listKits(owner);
    expect(items.map((i) => i.topic)).toEqual(["Ohm's law", "Refraction of light"]);
    expect(items[0]).toMatchObject({ class: 10, subject: "Science", language: "en" });
    expect(await listKits(other)).toEqual([]);
  });

  it("searches by question, topic or chapter", async () => {
    expect((await listKits(owner, "explain")).map((i) => i.topic)).toEqual(["Refraction of light"]); // question text
    expect((await listKits(owner, "ohm")).map((i) => i.topic)).toEqual(["Ohm's law"]); // topic
    expect(await listKits(owner, "Reflection")).toHaveLength(2); // chapter title matches both
    expect(await listKits(owner, "100%")).toEqual([]); // wildcards are escaped
  });

  it("never returns or deletes another teacher's kit", async () => {
    const id = await saveKit(owner, "Private", res("Private kit"));
    expect(await getKit(other, id)).toBeNull();
    expect(await deleteKit(other, id)).toBe(false);
    expect(((await getKit(owner, id))?.response as KitResponse).kits.en?.topic).toBe("Private kit");
    expect(await deleteKit(owner, id)).toBe(true);
    expect(await getKit(owner, id)).toBeNull();
  });
});

describe("rateLimit", () => {
  it("allows up to the limit per window, then says when to retry", async () => {
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 60_000, t + i).ok).toBe(true);
    const blocked = rateLimit("k", 3, 60_000, t + 10);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterS).toBe(60);
    expect(rateLimit("k", 3, 60_000, t + 60_001).ok).toBe(true);
    expect(rateLimit("other-key", 3, 60_000, t + 10).ok).toBe(true);
  });
});

const { crossSiteBlocked } = await import("@/lib/api/same-origin");
const { validDeviceId, newDeviceId } = await import("@/lib/auth/session");

describe("crossSiteBlocked", () => {
  const req = (headers: Record<string, string>) => new Request("http://localhost:3000/api/query", { method: "POST", headers: { host: "localhost:3000", ...headers } });

  it("allows same-origin requests and requests without browser headers", async () => {
    expect(crossSiteBlocked(req({ origin: "http://localhost:3000", "sec-fetch-site": "same-origin" }))).toBeNull();
    expect(crossSiteBlocked(req({}))).toBeNull();
  });

  it("blocks requests from other sites", async () => {
    expect(crossSiteBlocked(req({ origin: "https://evil.example", "sec-fetch-site": "cross-site" }))?.status).toBe(403);
    expect(crossSiteBlocked(req({ origin: "https://evil.example" }))?.status).toBe(403);
    expect(crossSiteBlocked(req({ "sec-fetch-site": "same-site" }))?.status).toBe(403);
    expect(crossSiteBlocked(req({ origin: "not a url" }))?.status).toBe(403);
  });
});

describe("device ids", () => {
  it("accepts generated ids and rejects junk", async () => {
    expect(validDeviceId(newDeviceId())).toBe(true);
    expect(validDeviceId("short")).toBe(false);
    expect(validDeviceId("a".repeat(30) + "<script>")).toBe(false);
    expect(validDeviceId(undefined)).toBe(false);
  });
});
