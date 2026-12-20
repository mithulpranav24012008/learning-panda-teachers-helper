# Integrating with LearningPanda

Panda Teacher Companion is built to drop into LearningPanda with little work on either side. This page is for LearningPanda's engineers.

## Same stack, same look

| | LearningPanda (observed on learningpanda.ai, 20 Dec 2026) | Panda Teacher Companion |
|---|---|---|
| Framework | Next.js 16.5 App Router, Turbopack | Next.js 16.5 App Router, Turbopack |
| Language / styling | TypeScript, utility CSS | TypeScript, Tailwind CSS v4 |
| Auth endpoints | Own `/api/auth/*`; `GET /api/auth/session-status` → `{ "loggedIn": false }` | Own `/api/auth/*`; `GET /api/auth/session-status` → `{ "loggedIn": true, "role": "teacher", "name": "…" }` (same shape) |
| Sign-in | Google, email, Cloudflare Turnstile | LearningPanda sign-in bridge (below); demo sign-in for judging |
| Brand | `#1F6D00` green, `#FFFDF7` cream, `#223141` ink, glass cards, pill buttons, Fredoka on app screens | The same tokens (`src/app/globals.css`, `docs/design-tokens.md`); Fredoka headings, Inter text, Noto Sans Devanagari for Hindi |

Because both are Next.js App Router apps, the code can also be moved into LearningPanda's repository as a route group (`app/(teacher)/…`) later; the agent (`src/agent`), search (`src/lib/search`) and pedagogy (`src/lib/pedagogy`) modules have no UI dependencies.

## Three ways to connect

Pick any combination. Each is switched on by an environment variable and off when it is empty.

| | What the teacher sees | LearningPanda builds | Setting |
|---|---|---|---|
| **1. Sign-in bridge** | A "Teacher tools" button on LearningPanda opens this app, already signed in | Sign a one-time token, redirect | `LP_SHARED_SECRET` |
| **2. Embed** | The kit workspace or class planner inside a LearningPanda page | Sign a token, render an `<iframe>` | `LP_SHARED_SECRET`, `LP_EMBED_ORIGINS` |
| **3. Partner API** | LearningPanda's own screens, filled with kits and plans | Call `/api/v1/*` from their server | `LP_API_KEYS` |

### The sign-in token (used by 1 and 2)

A JWT signed with **HS256** and the shared secret. Only teachers; valid for at most 10 minutes; works once.

```json
{ "iss": "learningpanda", "aud": "panda-teacher-companion", "sub": "<LearningPanda user id>",
  "name": "Mrs. Iyer", "role": "teacher", "iat": 1766200000, "exp": 1766200300, "jti": "<random, unique>" }
```

On LearningPanda's server (Node, no library needed):

```ts
import crypto from "node:crypto";
const b64 = (x: string) => Buffer.from(x).toString("base64url");
export function teacherToolsToken(user: { id: string; name: string }) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64(JSON.stringify({ iss: "learningpanda", aud: "panda-teacher-companion", sub: user.id, name: user.name,
    role: "teacher", iat: now, exp: now + 300, jti: crypto.randomUUID() }));
  const sig = crypto.createHmac("sha256", process.env.PTC_SHARED_SECRET!).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}
```

Any standard JWT library (`jose`, `jsonwebtoken`) produces the same token. `npm run lp:token` here prints test tokens and links.

What we check: signature (constant-time), `alg` is HS256 (never `none`), issuer, audience, expiry, lifetime ≤ 10 minutes, `role: "teacher"`, a well-formed `sub` and `jti`, and that the `jti` has not been used. Each LearningPanda user becomes one teacher here (`teachers.external_id = "lp:<sub>"`), with their own private history.

### 1. Sign-in bridge

```
302 → https://<teacher-app>/auth/learningpanda?token=<token>&next=/plan
```

On a teacher's first visit they are asked once what they teach (classes, subjects, language) and then sent on to `next`; it can be changed later in Settings. `next` is any path on this app (`/`, `/plan`, `/?class=10&subject=Science&chapter=jesc1:11`); anything else falls back to `/`. A bad, expired or reused token lands on our sign-in page with a message telling the teacher to open Teacher tools again from LearningPanda.

### 2. Embed

```html
<iframe src="https://<teacher-app>/embed/plan?token=<token>" title="Class planner" style="width:100%;border:0"></iframe>
<iframe src="https://<teacher-app>/embed/kit?token=<token>&class=10&subject=Science&q=Ohm%27s%20law" title="Teaching kit"></iframe>
```

- Only the origins in `LP_EMBED_ORIGINS` can frame `/embed/*` (CSP `frame-ancestors`); every other page refuses all framing.
- Embedded pages have no header, footer or sign-in of their own. Browsers block our cookie inside a third-party iframe, so the page keeps the session in memory and sends it as `Authorization: Session …` to our API. Reloading needs a new token.
- `/embed/kit` accepts the same pre-fill parameters as the workspace: `class`, `subject`, `chapter` (`jesc1:11`), `q`, `lang` (`en`, `hi`, `both`). Without them it starts from the teacher's saved profile (classes, subjects, language), if they have one.

Events sent to the parent page with `postMessage`, only to an allowed origin:

| `type` | Fields | When |
|---|---|---|
| `ptc:ready` | `page` (`kit` or `plan`) | Loaded |
| `ptc:resize` | `height` (px) | Content height changed — set the iframe height to avoid a second scrollbar |
| `ptc:kit` | `history_id`, `topic`, `languages` | A kit was made (saved to the teacher's history) |
| `ptc:plan` | `history_id`, `title`, `minutes`, `topics` | A class plan was made |

```js
addEventListener("message", (e) => {
  if (e.origin !== "https://<teacher-app>") return;
  if (e.data?.type === "ptc:resize") iframe.style.height = `${e.data.height}px`;
});
```

### 3. Partner API

Server to server, `Authorization: Bearer <one of LP_API_KEYS>`. The spec is at **`GET /api/v1/openapi.json`** (OpenAPI 3.1, generated from the same validators the routes use).

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/health` | `{ api_version, status: "ok" \| "not_ready" }` (no key) |
| `GET /api/v1/syllabus?class=10` | Subjects, books and chapters |
| `POST /api/v1/kits` | `{ query, language?, filters?, previous?, teacher? }` → `{ api_version, data: kit \| clarify \| refusal, history_id? }` |
| `POST /api/v1/plans` | `{ topics, minutes, cls, subject?, language, resources?, resources_note?, teacher? }` → `{ api_version, data: plan \| refusal \| not_found, history_id? }` |

`teacher: { id, name }` saves the result to that LearningPanda teacher's history (the same history the bridge and embed show). Errors are `{ api_version, error, message }` with 400, 401, 429 (with `Retry-After`) or 503. Rate limit: `LP_API_RATE_PER_MIN` per key (default 60). No CORS headers are sent, so the key cannot be used from a browser.

```bash
curl -s https://<teacher-app>/api/v1/plans -H "Authorization: Bearer $KEY" -H "content-type: application/json" \
  -d '{"topics":["Ohm'"'"'s law"],"minutes":40,"cls":10,"language":"en","teacher":{"id":"lp-123","name":"Mrs. Iyer"}}'
```

## Settings

| Variable | Default | Purpose |
|---|---|---|
| `LP_SHARED_SECRET` | — (bridge and embed off) | HS256 secret shared with LearningPanda; at least 32 random bytes |
| `LP_EMBED_ORIGINS` | `https://www.learningpanda.ai,https://learningpanda.ai` | Who may frame `/embed/*` and receive events |
| `LP_API_KEYS` | — (API off) | Comma-separated keys; rotate by adding the new key, switching, then removing the old |
| `LP_API_RATE_PER_MIN` | 60 | Partner API requests per minute per key |

## Checked

- Unit tests (`tests/unit/integration.test.ts`): valid tokens; wrong signature, issuer, audience, role, expiry, lifetime; the `none` algorithm; one-time use; one teacher per LearningPanda user; API keys; safe redirects; the session header; the OpenAPI spec.
- Live, on a stand-in LearningPanda page served from another origin: the planner loaded in an iframe signed in from the token, made and saved a 40-minute plan, and the parent page received `ptc:ready`, `ptc:resize` and `ptc:plan`. Headers: `/embed/*` allows only the listed origins; every other page sends `frame-ancestors 'none'` and `X-Frame-Options: DENY`. The bridge signs in once, refuses a reused token and ignores off-site `next` values.

## Not done yet

- **HTTPS:** in production the session cookie is `Secure`; serve both apps over HTTPS.
- **Shared database or SSO provider:** teachers are mapped by LearningPanda user id; if LearningPanda later issues tokens from an identity provider with public keys (RS256/JWKS), swap `verifyLpToken` for a JWKS check.
- **Branding sign-off:** the look follows LearningPanda's public site; final use of their name and logo needs their approval (this is an unofficial hackathon entry).
