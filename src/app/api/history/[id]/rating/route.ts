import { connection } from "next/server";
import { z } from "zod";
import { crossSiteBlocked } from "@/lib/api/same-origin";
import { sessionFromRequest } from "@/lib/auth/session";
import { rateKit } from "@/lib/history";

const Body = z
  .object({
    answers: z
      .object({
        accurate: z.boolean().optional(),
        level: z.boolean().optional(),
        misconceptions: z.boolean().optional(),
        thinking: z.boolean().optional(),
        ready: z.boolean().optional(),
      })
      .strict(),
    comment: z.string().max(500).default(""),
  })
  .strict();

/** PUT /api/history/:id/rating — the owner's checklist rating of a saved kit. */
export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const blocked = crossSiteBlocked(request);
  if (blocked) return blocked;
  const s = sessionFromRequest(request);
  if (!s) return Response.json({ error: "unauthorized", message: "Please sign in." }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request", message: "That rating could not be read." }, { status: 400 });
  const { id } = await ctx.params;
  return await rateKit(s.id, id, parsed.data)
    ? Response.json({ ok: true })
    : Response.json({ error: "not_found", message: "This kit is not in your history." }, { status: 404 });
}
