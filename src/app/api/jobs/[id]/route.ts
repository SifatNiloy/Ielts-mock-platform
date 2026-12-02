import { getJob } from "@/lib/server/jobs";
import { ok, type Ctx } from "@/lib/server/http";

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const job = getJob(id);
  if (!job) return ok({ error: "Job not found (the server may have restarted)" }, { status: 404 });
  return ok({ job });
}
