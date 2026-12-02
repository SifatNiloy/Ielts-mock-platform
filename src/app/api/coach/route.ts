import { buildStudyPlan, coachChat } from "@/lib/server/coach";
import { getCoach, saveCoach } from "@/lib/server/db";
import { body, fail, ok } from "@/lib/server/http";

export async function GET() {
  try {
    return ok({ coach: await getCoach() });
  } catch (e) {
    return fail(e);
  }
}

/** { action: "plan" } builds a study plan; { action: "chat", message } talks to the coach; { action: "clear" } clears chat */
export async function POST(req: Request) {
  try {
    const b = await body<{ action: string; message?: string }>(req);
    if (b.action === "plan") return ok({ plan: await buildStudyPlan() });
    if (b.action === "chat" && b.message?.trim()) return ok({ reply: await coachChat(b.message.trim().slice(0, 2000)) });
    if (b.action === "clear") {
      const c = await getCoach();
      await saveCoach({ ...c, chat: [] });
      return ok({ ok: true });
    }
    return ok({ error: "Bad request" }, { status: 400 });
  } catch (e) {
    return fail(e);
  }
}
