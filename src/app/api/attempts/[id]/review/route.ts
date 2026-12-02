import { getAttempt, updateAttempt } from "@/lib/server/db";
import { reviewObjectiveSection } from "@/lib/server/coach";
import { fail, ok, type Ctx } from "@/lib/server/http";

/** AI debrief for the whole attempt's objective sections. Cached on the attempt. */
export async function POST(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const a = await getAttempt(id);
    if (!a) return ok({ error: "Not found" }, { status: 404 });
    const parts: string[] = [];
    for (let i = 0; i < a.sections.length; i++) {
      const s = a.sections[i];
      if ((s.skill === "reading" || s.skill === "listening") && s.result?.items) {
        parts.push(`### ${s.skill[0].toUpperCase() + s.skill.slice(1)}\n${await reviewObjectiveSection(a, i)}`);
      }
    }
    const text = parts.join("\n\n");
    await updateAttempt(id, (x) => {
      x.aiReview = text;
    });
    return ok({ review: text });
  } catch (e) {
    return fail(e);
  }
}
