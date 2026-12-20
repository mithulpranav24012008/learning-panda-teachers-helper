/**
 * Sign a LearningPanda sign-in token, for local testing. It is also the reference for LearningPanda's side:
 * their server does exactly this (HS256 with the shared secret) for a signed-in teacher.
 *
 *   LP_SHARED_SECRET=… npm run lp:token -- --sub=lp-user-42 --name="Mrs. Iyer" [--ttl=300]
 *
 * Prints the token and ready-made links for the sign-in bridge and the embedded pages.
 */
import crypto from "node:crypto";
import { signLpToken } from "../../src/lib/integration/learningpanda";

const arg = (name: string, fallback: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;
const secret = process.env.LP_SHARED_SECRET;
if (!secret) {
  console.error("Set LP_SHARED_SECRET (the same value the app uses).");
  process.exit(1);
}
const now = Math.floor(Date.now() / 1000);
const ttl = Math.min(600, Number(arg("ttl", "300")));
const make = () =>
  signLpToken(
    { iss: "learningpanda", aud: "panda-teacher-companion", sub: arg("sub", "lp-demo-teacher"), name: arg("name", "Demo Teacher"), role: "teacher", iat: now, exp: now + ttl, jti: crypto.randomUUID() },
    secret,
  );
const base = arg("base", "http://localhost:3000");
console.log(`Token (one use, ${ttl} s):\n${make()}\n`);
console.log(`Sign-in bridge:  ${base}/auth/learningpanda?token=${make()}&next=/plan`);
console.log(`Embedded kit:    ${base}/embed/kit?token=${make()}`);
console.log(`Embedded plan:   ${base}/embed/plan?token=${make()}`);
