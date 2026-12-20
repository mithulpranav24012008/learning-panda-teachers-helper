import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { gemini, models, withRetry } from "../lib/gemini/client";
import type { SearchHit } from "../lib/search/types";
import { claimsOf, type Claim, type Kit } from "./schema";
import { sourceBlocks } from "./retrieve";

export interface Verification {
  /** Source ids the kit cited that were not among the retrieved sources (removed from the kit). */
  badIds: string[];
  claims: Claim[];
  unsupported: { claim: Claim; reason: string }[];
  /** Share of factual claims that are unsupported (0 when there are none). */
  unsupportedRatio: number;
  /** True when the grounding check itself could not run (e.g. quota), so the result is unknown. */
  skipped: boolean;
}

/** Fix an id that differs from a retrieved one only by zero-padding ("jesc1-ch09-31" → "jesc1-ch09-031"). */
export function repairId(id: string, allowed: Set<string>): string | null {
  if (allowed.has(id)) return id;
  const m = id.trim().match(/^(.*?)-?(\d+)$/);
  if (m) {
    const candidate = `${m[1]}-${m[2].padStart(3, "0")}`;
    if (allowed.has(candidate)) return candidate;
  }
  return null;
}

/** Repair or remove cited ids that were not retrieved. Returns the ids removed. Mutates the kit (or plan). */
export function dropBadIds(kit: Kit | object, allowed: Set<string>): string[] {
  const bad = new Set<string>();
  const clean = (ids: string[]) =>
    ids.flatMap((id) => {
      const fixed = repairId(id, allowed);
      if (fixed) return [fixed];
      bad.add(id);
      return [];
    });
  const walk = (node: unknown) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") {
      const o = node as Record<string, unknown>;
      if (Array.isArray(o.source_ids)) o.source_ids = clean(o.source_ids as string[]);
      Object.values(o).forEach(walk);
    }
  };
  walk(kit);
  return [...bad];
}

const VerdictSchema = z.object({
  results: z.array(z.object({ index: z.number(), supported: z.boolean(), reason: z.string() })),
});

let verifyPrompt: string | null = null;

/** Ask the fast model which claims are not supported by the sources. */
async function checkClaims(claims: Claim[], sources: SearchHit[], model: string): Promise<{ index: number; supported: boolean; reason: string }[]> {
  verifyPrompt ??= fs.readFileSync(path.join(process.cwd(), "prompts", "system", "verify.md"), "utf8");
  const list = claims.map((c, i) => `${i}. [cites: ${c.source_ids.join(", ") || "none"}] ${c.text}`).join("\n");
  // A stalled call must not hang the request: give up after 30 s (the kit is then marked "not fully checked").
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(process.env.VERIFY_TIMEOUT_MS ?? 30_000));
  try {
    const res = await withRetry(
      () =>
        gemini().models.generateContent({
          model,
          contents: `CLAIMS:\n${list}\n\nSOURCES:\n${sourceBlocks(sources)}`,
          config: {
            systemInstruction: verifyPrompt!,
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(VerdictSchema, { target: "draft-7" }),
            temperature: 0,
            abortSignal: controller.signal,
          },
        }),
      { retries: 2 },
    );
    return VerdictSchema.parse(JSON.parse(res.text ?? "{}")).results;
  } finally {
    clearTimeout(timer);
  }
}

/** Check claims with the fast model, then with the fallback model if the first is overloaded. */
async function checkWithFallback(claims: Claim[], sources: SearchHit[]) {
  try {
    return await checkClaims(claims, sources, models.fast);
  } catch (err) {
    if (models.fallback === models.fast) throw err;
    return await checkClaims(claims, sources, models.fallback);
  }
}

export async function verifyKit(kit: Kit, sources: SearchHit[]): Promise<Verification> {
  const badIds = dropBadIds(kit, new Set(sources.map((s) => s.id)));
  return checkGrounding(claimsOf(kit), sources, badIds);
}

/** Check a list of cited claims against the sources (used for kits and session plans). */
export async function checkGrounding(claims: Claim[], sources: SearchHit[], badIds: string[] = []): Promise<Verification> {
  if (claims.length === 0) return { badIds, claims, unsupported: [], unsupportedRatio: 0, skipped: false };
  // Claims with no valid citation are unsupported by definition.
  const uncited = claims.filter((c) => c.source_ids.length === 0);
  let verdicts: { index: number; supported: boolean; reason: string }[];
  try {
    verdicts = await checkWithFallback(claims, sources);
  } catch (err) {
    console.warn(`[verify] grounding check skipped: ${(err as Error).message?.slice(0, 100)}`);
    return { badIds, claims, unsupported: uncited.map((claim) => ({ claim, reason: "no valid source cited" })), unsupportedRatio: uncited.length / claims.length, skipped: true };
  }
  const unsupported = verdicts
    .filter((v) => !v.supported && claims[v.index])
    .map((v) => ({ claim: claims[v.index], reason: v.reason }));
  for (const c of uncited) if (!unsupported.some((u) => u.claim === c)) unsupported.push({ claim: c, reason: "no valid source cited" });
  return { badIds, claims, unsupported, unsupportedRatio: unsupported.length / claims.length, skipped: false };
}

/** Numbers that appear in a text: Latin and Devanagari digits, decimals. Single digits are ignored (list markers, "one"). */
export function numbersIn(text: string): string[] {
  const ascii = text.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d)));
  return (ascii.match(/\d+(?:\.\d+)?/g) ?? []).filter((n) => n.length > 1 || n.includes("."));
}

/** Numbers that appear in one language's kit but not the other's (for "both" mode). */
export function numberMismatch(en: Kit, hi: Kit): string[] {
  const set = (k: Kit) => new Set(claimsOf(k).flatMap((c) => numbersIn(c.text)));
  const a = set(en);
  const b = set(hi);
  return [...[...a].filter((n) => !b.has(n)), ...[...b].filter((n) => !a.has(n))];
}
