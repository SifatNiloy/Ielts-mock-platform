import { deleteTest, getTest } from "@/lib/server/db";
import { fail, ok, type Ctx } from "@/lib/server/http";
import type { ListeningContent, QuestionGroup, ReadingContent, TestRecord } from "@/lib/types";

function stripGroups(groups: QuestionGroup[]): QuestionGroup[] {
  return groups.map((g) => ({
    ...g,
    questions: g.questions.map(({ number, text, options }) => ({ number, text, options, answer: [] })),
  }));
}

/** Remove answer keys before sending a test to the exam screen. */
function stripAnswers(t: TestRecord): TestRecord {
  if (t.skill === "reading") {
    const c = t.content as ReadingContent;
    return { ...t, content: { sections: c.sections.map((s) => ({ ...s, groups: stripGroups(s.groups) })) } };
  }
  if (t.skill === "listening") {
    const c = t.content as ListeningContent;
    return { ...t, content: { parts: c.parts.map((p) => ({ ...p, segments: p.segments.map((s) => ({ ...s, lines: [] })), groups: stripGroups(p.groups) })) } };
  }
  return t;
}

export async function GET(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const t = await getTest(id);
    if (!t) return ok({ error: "Not found" }, { status: 404 });
    const full = new URL(req.url).searchParams.get("full") === "1";
    return ok({ test: full ? t : stripAnswers(t) });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    if (id.startsWith("seed-")) return ok({ error: "Built-in tests cannot be deleted" }, { status: 400 });
    await deleteTest(id);
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
