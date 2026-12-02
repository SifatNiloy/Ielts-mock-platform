import { retryScoring, saveProgress, startSection, submitSection } from "@/lib/server/attempts";
import { body, fail, ok } from "@/lib/server/http";
import type { AttemptSection } from "@/lib/types";

type Ctx = { params: Promise<{ id: string; index: string }> };
type Payload = Pick<AttemptSection, "answers" | "flags" | "writing" | "timeSpentSec">;

/** PATCH = autosave, POST ?action=submit|start|retry */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const { id, index } = await ctx.params;
    const attempt = await saveProgress(id, Number(index), await body<Payload>(req));
    return ok({ ok: true, status: attempt.sections[Number(index)]?.status });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    const { id, index } = await ctx.params;
    const action = new URL(req.url).searchParams.get("action") ?? "submit";
    const i = Number(index);
    if (action === "start") return ok({ attempt: await startSection(id, i) });
    if (action === "retry") {
      await retryScoring(id, i);
      return ok({ ok: true });
    }
    return ok({ attempt: await submitSection(id, i, await body<Payload>(req)) });
  } catch (e) {
    return fail(e);
  }
}
