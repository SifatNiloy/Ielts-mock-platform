import { deleteAttempt, getAttempt } from "@/lib/server/db";
import { isScoringActive, retryScoring } from "@/lib/server/attempts";
import { fail, ok, type Ctx } from "@/lib/server/http";

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const a = await getAttempt(id);
    if (!a) return ok({ error: "Not found" }, { status: 404 });
    // Self-heal: a section stuck in "scoring" after a server restart gets re-queued.
    for (let i = 0; i < a.sections.length; i++) {
      const s = a.sections[i];
      if (s.status === "scoring" && !isScoringActive(id, i)) {
        await retryScoring(id, i);
      }
    }
    return ok({ attempt: await getAttempt(id) });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    await deleteAttempt(id);
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
