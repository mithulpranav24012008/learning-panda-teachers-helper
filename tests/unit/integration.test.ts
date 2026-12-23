import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Throwaway data folder and known secrets for the LearningPanda integration.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ptc-lp-test-"));
process.env.APP_DATA_DIR = tmp; // the generated sign-in secret goes here
process.env.LP_SHARED_SECRET = "test-shared-secret-0123456789";
process.env.LP_API_KEYS = "key-one, key-two";
delete process.env.LP_EMBED_ORIGINS;

const lp = await import("@/lib/integration/learningpanda");
const { encodeSession, sessionFromRequest } = await import("@/lib/auth/session");
const { openApiSpec } = await import("@/lib/integration/openapi");

const SECRET = "test-shared-secret-0123456789";
const now = Math.floor(Date.now() / 1000);
const good = (extra: Record<string, unknown> = {}) =>
  lp.signLpToken({ iss: "learningpanda", aud: "panda-teacher-companion", sub: "lp-user-42", name: "Mrs. Iyer", role: "teacher", iat: now, exp: now + 300, jti: `jti-${Math.random().toString(36).slice(2)}`, ...extra }, SECRET);

describe("LearningPanda tokens", () => {
  it("accept a valid teacher token", async () => {
    const r = lp.verifyLpToken(good(), SECRET);
    expect(r.ok && r.claims).toMatchObject({ sub: "lp-user-42", name: "Mrs. Iyer", role: "teacher" });
  });

  it("reject wrong signature, issuer, audience, role, expiry and over-long lifetime", async () => {
    const err = (t: string) => {
      const r = lp.verifyLpToken(t, SECRET);
      return r.ok ? "ok" : r.error;
    };
    expect(err(lp.signLpToken({ iss: "learningpanda", aud: "panda-teacher-companion", sub: "x", role: "teacher", iat: now, exp: now + 60, jti: "jti-00000001" }, "other-secret"))).toBe("bad_signature");
    expect(err(good({ iss: "someone-else" }))).toBe("wrong_issuer");
    expect(err(good({ aud: "another-app" }))).toBe("wrong_audience");
    expect(err(good({ aud: ["another-app", "panda-teacher-companion"] }))).toBe("ok");
    expect(err(good({ role: "student" }))).toBe("not_teacher");
    expect(err(good({ iat: now - 400, exp: now - 100 }))).toBe("expired");
    expect(err(good({ exp: now + 3600 }))).toBe("too_long");
    expect(err(good({ jti: "short" }))).toBe("bad_claims");
    expect(err(good({ sub: "bad id with spaces" }))).toBe("bad_claims");
    expect(err("not.a.jwt!")).toBe("malformed");
    expect(lp.verifyLpToken(good(), null)).toEqual({ ok: false, error: "not_configured" });
  });

  it("reject the 'none' algorithm", async () => {
    const [, body] = good().split(".");
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    expect(lp.verifyLpToken(`${header}.${body}.AAAA`, SECRET)).toEqual({ ok: false, error: "malformed" });
  });

  it("work only once", async () => {
    const t = good();
    expect((await lp.consumeLpToken(t)).ok).toBe(true);
    expect(await lp.consumeLpToken(t)).toEqual({ ok: false, error: "used" });
  });

  it("map a LearningPanda user to the same teacher every time, and keep users apart", async () => {
    const a1 = await lp.sessionForLpUser("lp-user-1", "Mr. Rao");
    const a2 = await lp.sessionForLpUser("lp-user-1", "Mr. K. Rao");
    const b = await lp.sessionForLpUser("lp-user-2", "Mr. Rao");
    expect(a2.id).toBe(a1.id);
    expect(a2.name).toBe("Mr. K. Rao");
    expect(b.id).not.toBe(a1.id);
  });
});

describe("partner API keys and redirects", () => {
  const req = (auth?: string) => new Request("http://localhost/api/v1/kits", { method: "POST", headers: auth ? { authorization: auth } : {} });

  it("accept only configured keys", async () => {
    expect(lp.apiKeyValid(req("Bearer key-one"))).toBe(true);
    expect(lp.apiKeyValid(req("Bearer key-two"))).toBe(true);
    expect(lp.apiKeyValid(req("Bearer key-three"))).toBe(false);
    expect(lp.apiKeyValid(req())).toBe(false);
    expect(lp.apiKeyValid(req("Bearer key-one"), [])).toBe(false);
  });

  it("only redirect to paths on this site", async () => {
    expect(lp.safeNext("/plan")).toBe("/plan");
    expect(lp.safeNext("/?class=10&subject=Science")).toBe("/?class=10&subject=Science");
    expect(lp.safeNext("//evil.example")).toBe("/");
    expect(lp.safeNext("https://evil.example")).toBe("/");
    expect(lp.safeNext("/\\evil.example")).toBe("/");
    expect(lp.safeNext(null)).toBe("/");
  });

  it("default embed origins to LearningPanda", async () => {
    expect(lp.lpConfig().embedOrigins).toEqual(["https://www.learningpanda.ai", "https://learningpanda.ai"]);
  });
});

describe("embedded sessions", () => {
  it("are accepted from an Authorization: Session header (iframes cannot use cookies)", async () => {
    const s = await lp.sessionForLpUser("lp-user-9", "Ms. Das");
    const value = encodeSession(s);
    const fromHeader = sessionFromRequest(new Request("http://localhost/api/plan", { headers: { authorization: `Session ${value}` } }));
    expect(fromHeader?.id).toBe(s.id);
    expect(sessionFromRequest(new Request("http://localhost/api/plan", { headers: { authorization: "Session forged.value" } }))).toBeNull();
  });
});

describe("OpenAPI spec", () => {
  it("describes every partner endpoint with request schemas from the validators", async () => {
    const spec = openApiSpec("https://teacher.example");
    expect(spec.openapi).toBe("3.1.0");
    expect(Object.keys(spec.paths)).toEqual(["/api/v1/health", "/api/v1/syllabus", "/api/v1/kits", "/api/v1/plans"]);
    const plan = spec.components.schemas.PlanRequest as { properties: Record<string, unknown>; required?: string[] };
    expect(Object.keys(plan.properties)).toEqual(expect.arrayContaining(["topics", "minutes", "cls", "language", "resources", "teacher"]));
    expect(plan.required).toEqual(expect.arrayContaining(["topics", "minutes", "cls", "language"]));
    expect(spec.servers[0].url).toBe("https://teacher.example");
  });
});
