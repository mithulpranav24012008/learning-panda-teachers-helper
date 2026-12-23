import crypto from "node:crypto";
import { z } from "zod";
import { rateLimit } from "../api/rate-limit";
import { apiKeyValid, lpConfig, sessionForLpUser } from "./learningpanda";

/**
 * Helpers for the partner API (/api/v1/*), called server-to-server by LearningPanda with an API key.
 * The API uses no cookies, so it is not open to cross-site requests, and sends no CORS headers, so a
 * browser page cannot read it (the key must stay on LearningPanda's server).
 */

export const API_VERSION = "v1";

/** The LearningPanda teacher a request is made for; their kits and plans are saved to their history. */
export const TeacherRef = z
  .object({
    id: z.string().regex(/^[\w.:@-]{1,128}$/, "teacher.id must be LearningPanda's user id (letters, digits, . : @ _ -)."),
    name: z.string().trim().min(1).max(60),
  })
  .strict();

export function apiError(status: number, error: string, message: string, headers: Record<string, string> = {}) {
  return Response.json({ api_version: API_VERSION, error, message }, { status, headers });
}

/** Checks the API key and the per-key rate limit. Returns an error response, or null to go on. */
export function guardPartner(request: Request): Response | null {
  if (!lpConfig().apiKeys.length) return apiError(503, "not_configured", "The partner API is not enabled on this server (set LP_API_KEYS).");
  if (!apiKeyValid(request)) return apiError(401, "unauthorized", "Send a valid API key: Authorization: Bearer <key>.", { "WWW-Authenticate": 'Bearer realm="panda-teacher-companion"' });
  const key = request.headers.get("authorization")!.replace(/^Bearer\s+/i, "");
  const id = `api:${crypto.createHash("sha256").update(key).digest("hex").slice(0, 16)}`;
  const limit = rateLimit(id, Number(process.env.LP_API_RATE_PER_MIN ?? 60), 60_000);
  if (!limit.ok) return apiError(429, "too_many_requests", `Rate limit reached. Try again in ${limit.retryAfterS} seconds.`, { "Retry-After": String(limit.retryAfterS) });
  return null;
}

/** The internal teacher id for a LearningPanda teacher (created on first use). */
export async function teacherIdFor(ref: z.infer<typeof TeacherRef> | undefined): Promise<string | null> {
  return ref ? (await sessionForLpUser(ref.id, ref.name)).id : null;
}

export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => null);
}
