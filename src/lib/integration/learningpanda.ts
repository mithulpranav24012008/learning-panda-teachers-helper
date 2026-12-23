import crypto from "node:crypto";
import { changed, many, one } from "../db";
import type { Session } from "../auth/session";
import { SESSION_DAYS } from "../auth/session";

/**
 * Integration with LearningPanda (Next.js 16 App Router, its own /api/auth, Google and email sign-in).
 *
 * Three ways in, all configured by environment variables (see docs/integration.md):
 * 1. Sign-in bridge: LearningPanda signs a short-lived token for a signed-in teacher and sends them to
 *    /auth/learningpanda?token=…; they land here signed in, with their own history.
 * 2. Embed: the same token opens /embed/kit or /embed/plan inside an iframe on LearningPanda.
 * 3. Partner API: LearningPanda's server calls /api/v1/* with an API key.
 *
 * Token format: a JWT signed with HS256 and the shared secret LP_SHARED_SECRET.
 *   header  { "alg": "HS256", "typ": "JWT" }
 *   claims  { iss: "learningpanda", aud: "panda-teacher-companion", sub: "<LearningPanda user id>",
 *             name: "<display name>", role: "teacher", iat, exp (at most 10 minutes after iat), jti: "<unique>" }
 * Tokens work once (the jti is remembered until it expires) and only for teachers.
 */

export const LP_ISSUER = "learningpanda";
export const LP_AUDIENCE = "panda-teacher-companion";
const MAX_TOKEN_LIFETIME_S = 600;
const CLOCK_SKEW_S = 60;

export const DEFAULT_LP_ORIGINS = ["https://www.learningpanda.ai", "https://learningpanda.ai"];

export function lpConfig() {
  const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return {
    sharedSecret: process.env.LP_SHARED_SECRET || null,
    apiKeys: list(process.env.LP_API_KEYS),
    /** Sites allowed to embed /embed/* in an iframe and to receive its postMessage events. */
    embedOrigins: list(process.env.LP_EMBED_ORIGINS).length ? list(process.env.LP_EMBED_ORIGINS) : DEFAULT_LP_ORIGINS,
  };
}

export interface LpClaims {
  sub: string;
  name: string;
  role: "teacher";
  jti: string;
  exp: number;
  iat: number;
}

export type TokenError = "not_configured" | "malformed" | "bad_signature" | "wrong_issuer" | "wrong_audience" | "expired" | "too_long" | "not_teacher" | "bad_claims" | "used";

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

/** Sign a token the way LearningPanda would (used by tests and scripts/integration/sign-token.ts). */
export function signLpToken(claims: Partial<LpClaims> & Record<string, unknown>, secret: string): string {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(claims));
  const sig = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

/** Check a LearningPanda token's signature and claims. Does not mark it used (see consumeLpToken). */
export function verifyLpToken(token: string, secret: string | null, nowMs = Date.now()): { ok: true; claims: LpClaims } | { ok: false; error: TokenError } {
  if (!secret) return { ok: false, error: "not_configured" };
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]+$/.test(p))) return { ok: false, error: "malformed" };
  let header: { alg?: string };
  let c: Record<string, unknown>;
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    c = JSON.parse(Buffer.from(parts[1], "base64url").toString());
  } catch {
    return { ok: false, error: "malformed" };
  }
  if (header.alg !== "HS256") return { ok: false, error: "malformed" };
  const expected = crypto.createHmac("sha256", secret).update(`${parts[0]}.${parts[1]}`).digest();
  const given = Buffer.from(parts[2], "base64url");
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return { ok: false, error: "bad_signature" };
  if (c.iss !== LP_ISSUER) return { ok: false, error: "wrong_issuer" };
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!aud.includes(LP_AUDIENCE)) return { ok: false, error: "wrong_audience" };
  const now = Math.floor(nowMs / 1000);
  if (typeof c.exp !== "number" || typeof c.iat !== "number") return { ok: false, error: "bad_claims" };
  if (c.exp <= now || c.iat > now + CLOCK_SKEW_S) return { ok: false, error: "expired" };
  if (c.exp - c.iat > MAX_TOKEN_LIFETIME_S) return { ok: false, error: "too_long" };
  if (c.role !== "teacher") return { ok: false, error: "not_teacher" };
  if (typeof c.sub !== "string" || !/^[\w.:@-]{1,128}$/.test(c.sub) || typeof c.jti !== "string" || c.jti.length < 8 || c.jti.length > 128) {
    return { ok: false, error: "bad_claims" };
  }
  const name = typeof c.name === "string" ? c.name.replace(/\s+/g, " ").trim().slice(0, 60) : "";
  return { ok: true, claims: { sub: c.sub, name: name || "Teacher", role: "teacher", jti: c.jti, exp: c.exp, iat: c.iat } };
}

/** Mark a token's jti as used, so the same link cannot sign anyone in twice. False if already used. */
export async function consumeJti(jti: string, exp: number, nowMs = Date.now()): Promise<boolean> {
  await many("DELETE FROM lp_token_jti WHERE exp < $1", [Math.floor(nowMs / 1000)]);
  return (await changed("INSERT INTO lp_token_jti (jti, exp) VALUES ($1, $2) ON CONFLICT (jti) DO NOTHING RETURNING 1", [jti, exp])) === 1;
}

/** Verify and use up a token in one step. */
export async function consumeLpToken(token: string | null | undefined): Promise<{ ok: true; claims: LpClaims } | { ok: false; error: TokenError }> {
  if (!token) return { ok: false, error: "malformed" };
  const v = verifyLpToken(token, lpConfig().sharedSecret);
  if (!v.ok) return v;
  if (!(await consumeJti(v.claims.jti, v.claims.exp))) return { ok: false, error: "used" };
  return v;
}

/** The teacher record for a LearningPanda user (created on first sign-in), as a session. */
export async function sessionForLpUser(sub: string, name: string): Promise<Session> {
  const externalId = `lp:${sub}`;
  const row = await one<{ id: string }>("SELECT id FROM teachers WHERE external_id = $1", [externalId]);
  const id = row?.id ?? crypto.randomUUID();
  if (row) await many("UPDATE teachers SET name = $1 WHERE id = $2", [name, id]);
  else await many("INSERT INTO teachers (id, name, external_id) VALUES ($1, $2, $3)", [id, name, externalId]);
  return { id, name, role: "teacher", exp: Date.now() + SESSION_DAYS * 86_400_000 };
}

/** True if the request carries one of the partner API keys (Authorization: Bearer <key>). */
export function apiKeyValid(request: Request, keys = lpConfig().apiKeys): boolean {
  const m = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i);
  if (!m || !keys.length) return false;
  const given = crypto.createHash("sha256").update(m[1]).digest();
  return keys.some((k) => crypto.timingSafeEqual(given, crypto.createHash("sha256").update(k).digest()));
}

/** A same-site path to go to after sign-in; anything else falls back to the workspace. */
export function safeNext(next: string | null | undefined): string {
  return next && /^\/(?![/\\])[\w\-/.?=&%#]*$/.test(next) ? next : "/";
}
