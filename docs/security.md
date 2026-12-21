# Security

Review done on 18 Dec 2026. Scope: the Next.js app, its API, sign-in, stored data and the AI pipeline.

## Controls in place

| Area | Control | Where |
|---|---|---|
| HTTP headers | Content-Security-Policy (only this site's scripts, styles, fonts and connections; no frames, plugins or form posts elsewhere), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, location, payment, USB off; the microphone only for this site's own pages, used by dictation and voice notes on `/notes`; it must be allowed on every page because the policy is fixed at page load and the menu changes pages without a reload), `Cross-Origin-Opener-Policy: same-origin`; `X-Powered-By` removed | `next.config.ts` |
| Sign-in sessions | HMAC-SHA256 signed, httpOnly, `SameSite=Lax` cookie, `Secure` in production, 7-day expiry, constant-time signature check; secret from `AUTH_SECRET` or generated once (0600) into `data/` | `src/lib/auth/session.ts` |
| Demo identities | A teacher is a name **plus** a random per-browser id (httpOnly cookie), so typing someone's name in another browser does not open their history | `src/app/api/auth/demo/route.ts` |
| Cross-site requests | Every route that changes something (sign-in, sign-out, ask, delete) rejects requests whose `Origin` / `Sec-Fetch-Site` show another site (403), on top of `SameSite=Lax` | `src/lib/api/same-origin.ts` |
| Access control | All app pages and `/api/query`, `/api/history*` require a session; history is read and deleted only by its owner | `src/lib/auth/current.ts`, `src/lib/history.ts` |
| Abuse limits | 12 questions per minute per teacher; 10 sign-ins per minute per client; 500-character questions; 30 s / 60 s model timeouts | `src/app/api/*` |
| Input validation | zod schemas with `.strict()` on every request body; chapter and book ids checked against patterns before use | `src/lib/api/schemas.ts` |
| SQL | Parameterised statements everywhere; `LIKE` wildcards escaped; the only interpolated values are integer row ids from the database itself | `src/lib/search/`, `src/lib/history.ts` |
| XSS | React escapes all text, including AI output; the one `dangerouslySetInnerHTML` is a fixed theme script with no user data | `src/app/layout.tsx` |
| Secrets | Gemini key only in `.env.local` (git-ignored), read on the server only, never sent to the browser or logged; `/api/health` reports only whether a key is set | `src/lib/gemini/client.ts` |
| Logging and privacy | Logs hold a request id, outcome and timing, never the question text; only a teacher's display name and kits are stored; no student data | `src/app/api/query/route.ts` |
| AI safety | Rule checks refuse unsafe requests and prompt injection before any model call; the model must cite sources; a second pass checks every factual claim; the system prompt tells the model to ignore instructions inside the request or sources | `src/agent/` |
| Dependencies | `npm audit`: 0 known vulnerabilities (runtime and dev) on 18 Dec 2026 | `package-lock.json` |

## LearningPanda integration

| Area | Control | Where |
|---|---|---|
| Sign-in tokens | HS256 JWT from LearningPanda: constant-time signature check, `alg` must be HS256, issuer, audience, expiry, lifetime ≤ 10 min, teachers only, one-time `jti` (stored until expiry) | `src/lib/integration/learningpanda.ts` |
| Redirects | `next` after sign-in must be a path on this site; off-site values fall back to `/` | `safeNext` |
| Framing | Only `/embed/*` may be framed, and only by `LP_EMBED_ORIGINS`; all other pages send `frame-ancestors 'none'` and `X-Frame-Options: DENY` | `next.config.ts` |
| Embedded sessions | Held in memory, sent as `Authorization: Session …` (never in shared server state); cross-site checks still apply | `src/lib/client/api.ts`, `sessionFromRequest` |
| Events | `postMessage` only to an allowed parent origin | `postToParent` |
| Partner API | API keys compared by SHA-256 in constant time, per-key rate limit, strict request schemas, no cookies and no CORS (server-to-server only) | `src/lib/integration/partner.ts` |

## Tests

`tests/unit/auth-history.test.ts` covers forged, tampered and expired sessions, owner-only history, same-name-different-browser identities, the cross-site check and the rate limiter. `tests/unit/agent-rules.test.ts` runs the safety, scope and injection rules over the whole gold set.

## Known limits

- **Demo sign-in is not real authentication.** There is no password; it is meant for running the project locally and for judging. A public deployment should use a real identity provider (Google sign-in via OAuth, or school accounts) and set `DEMO_LOGIN=false`.
- **CSP allows inline scripts** (`'unsafe-inline'`) because Next.js inlines its bootstrap script and we apply the theme before first paint. A nonce-based policy (Next.js proxy) would be stricter for a hosted deployment.
- **No HTTPS-only headers** (`Strict-Transport-Security`, `upgrade-insecure-requests`) because judges run the app on `http://localhost`. Add them when serving over HTTPS.
- **The rate limiter is in memory**, so it resets on restart and does not span multiple server instances.
- **Sessions cannot be revoked early** (they are stateless); signing out deletes the cookie, and sessions expire after 7 days.

## Notes (typed, dictated, voice)

- Owner-only: every notes query includes the teacher's id; the audio route checks it too, and serves audio with `Cache-Control: private, no-store` and `nosniff`.
- Uploads: same-origin check, 30 notes a minute, 500 notes per teacher, 20,000 characters per note, 10 MB per recording. The declared audio type must be one browsers record in (webm, ogg, mp4, mpeg, wav) **and** the file's first bytes must match it, so an HTML or script file cannot be stored as "audio".
- Dictation runs in the browser (Web Speech API); only the resulting text reaches this server. In Chrome the browser sends the speech to Google's speech service; the page says so.
