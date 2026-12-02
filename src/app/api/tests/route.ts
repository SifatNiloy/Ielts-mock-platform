import { listTests } from "@/lib/server/db";
import { body, fail, ok } from "@/lib/server/http";
import { startJob } from "@/lib/server/jobs";
import { createMockTest, createPractice } from "@/lib/server/generate";
import { saveTest } from "@/lib/server/db";
import { synthesizeSegment } from "@/lib/server/tts";
import type { ListeningContent, Module, ReadingContent, Skill, TestRecord } from "@/lib/types";

function summary(t: TestRecord) {
  let questions: number | undefined;
  if (t.skill === "reading") questions = (t.content as ReadingContent).sections.reduce((a, s) => a + s.groups.reduce((b, g) => b + g.questions.length, 0), 0);
  if (t.skill === "listening") questions = (t.content as ListeningContent).parts.reduce((a, s) => a + s.groups.reduce((b, g) => b + g.questions.length, 0), 0);
  return {
    id: t.id,
    skill: t.skill,
    module: t.module,
    title: t.title,
    source: t.source,
    purpose: t.purpose,
    focus: t.focus,
    difficulty: t.difficulty,
    createdAt: t.createdAt,
    questions,
  };
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const skill = (url.searchParams.get("skill") as Skill) || undefined;
    const purpose = (url.searchParams.get("purpose") as "mock" | "practice") || undefined;
    const tests = await listTests({ skill, purpose });
    return ok({ tests: tests.map(summary) });
  } catch (e) {
    return fail(e);
  }
}

/**
 * Start an AI generation job.
 * Body: { kind: "mock" | "practice", skill, module, focus?, difficulty?, topic?, count? (1-10, mock only), withAudio? }
 * With count > 1 the job builds several different tests in a row (the freshness layer keeps them distinct).
 */
export async function POST(req: Request) {
  try {
    const b = await body<{ kind?: string; skill: Skill; module?: Module; focus?: string; difficulty?: string; topic?: string; count?: number; withAudio?: boolean }>(req);
    const mod: Module = b.module === "general" ? "general" : "academic";
    if (!["listening", "reading", "writing", "speaking"].includes(b.skill)) return ok({ error: "Invalid skill" }, { status: 400 });
    const count = b.kind === "practice" ? 1 : Math.min(10, Math.max(1, Math.floor(b.count ?? 1)));
    const label = b.kind === "practice" ? `${b.skill} practice (${b.focus ?? "mixed"})` : count > 1 ? `${count} new ${mod} ${b.skill} tests` : `New ${mod} ${b.skill} test`;
    const job = startJob("generate", label, async (progress) => {
      const ids: string[] = [];
      let title = "";
      for (let n = 1; n <= count; n++) {
        const prefix = count > 1 ? `Test ${n} of ${count}: ` : "";
        progress(
          prefix +
            (b.skill === "reading" && b.kind !== "practice"
              ? "writing 3 passages and 40 questions (1–3 minutes)…"
              : b.skill === "listening" && b.kind !== "practice"
                ? "writing 4 recordings and 40 questions (1–3 minutes)…"
                : "generating with AI…"),
        );
        const test =
          b.kind === "practice"
            ? await createPractice({ skill: b.skill, module: mod, focus: b.focus ?? "", difficulty: b.difficulty, topic: b.topic })
            : await createMockTest(b.skill, mod);
        await saveTest(test);
        ids.push(test.id);
        title = test.title;
        if (b.withAudio && test.skill === "listening") {
          const c = test.content as ListeningContent;
          const total = c.parts.reduce((a, p) => a + p.segments.length, 0);
          let done = 0;
          for (const part of c.parts)
            for (const seg of part.segments) {
              progress(`${prefix}recording audio ${++done}/${total}…`);
              await synthesizeSegment(part.speakers, seg.lines);
            }
        }
      }
      return { testId: ids[0], testIds: ids, title, count: ids.length };
    });
    return ok({ job });
  } catch (e) {
    return fail(e);
  }
}
