"use client";

/**
 * Browser-side helpers shared by the normal site and the embedded pages.
 *
 * On the normal site the session is a cookie. Inside an iframe on LearningPanda, browsers block our cookie
 * (it is third-party there), so the embedded page holds the session in memory and sends it as
 * "Authorization: Session <value>". Events for the LearningPanda page go through postMessage, only to an
 * origin on the allow-list.
 */

let embedSession: string | null = null;
let parentOrigin: string | null = null;

/** Called once by the embed shell, before any request is made. */
export function setEmbed(session: string, allowedOrigins: string[]) {
  // Browser only: on the server this module is shared by every request, so it must never hold a session.
  if (typeof window === "undefined") return;
  embedSession = session;
  parentOrigin = findParentOrigin(allowedOrigins);
}

export function isEmbedded(): boolean {
  return embedSession != null;
}

/** The embedding page's origin, if it is on the allow-list. */
export function findParentOrigin(allowed: string[]): string | null {
  if (typeof window === "undefined" || window.parent === window) return null;
  const candidates: string[] = [];
  const ancestors = (window.location as Location & { ancestorOrigins?: DOMStringList }).ancestorOrigins;
  if (ancestors?.length) candidates.push(ancestors[0]);
  try {
    if (document.referrer) candidates.push(new URL(document.referrer).origin);
  } catch {
    /* no referrer */
  }
  return candidates.find((o) => allowed.includes(o)) ?? null;
}

/** fetch for our own API: adds the embedded session when there is one. */
export function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (!embedSession) return fetch(input, init);
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Session ${embedSession}`);
  return fetch(input, { ...init, headers });
}

/** Events for the embedding page (namespaced "ptc:"). Nothing is sent when not embedded or the parent is not allowed. */
export type ParentEvent =
  | { type: "ptc:ready"; page: "kit" | "plan" }
  | { type: "ptc:resize"; height: number }
  | { type: "ptc:kit"; history_id?: string; topic: string; languages: string[] }
  | { type: "ptc:plan"; history_id?: string; title: string; minutes: number; topics: string[] };

export function postToParent(event: ParentEvent) {
  if (!parentOrigin) return;
  window.parent.postMessage(event, parentOrigin);
}
