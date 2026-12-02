import { getTest, readAudio } from "@/lib/server/db";
import { fail, ok, type Ctx } from "@/lib/server/http";
import { startJob } from "@/lib/server/jobs";
import { synthesizeSegment, ttsHash } from "@/lib/server/tts";
import type { ListeningContent } from "@/lib/types";

async function plan(id: string) {
  const t = await getTest(id);
  if (!t || t.skill !== "listening") return null;
  const c = t.content as ListeningContent;
  return c.parts.map((p) => ({
    part: p.number,
    context: p.context,
    segments: p.segments.map((s) => ({ from: s.from, to: s.to, hash: ttsHash(p.speakers, s.lines), words: s.lines.reduce((a, l) => a + l.text.split(/\s+/).length, 0) })),
    speakers: p.speakers,
    lines: p.segments.map((s) => s.lines),
  }));
}

/** Which audio segments are already generated for this test? */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const p = await plan(id);
    if (!p) return ok({ error: "Not a listening test" }, { status: 404 });
    const parts = await Promise.all(
      p.map(async (x) => ({
        part: x.part,
        context: x.context,
        segments: await Promise.all(x.segments.map(async (s) => ({ ...s, ready: !!(await readAudio(s.hash)) }))),
      })),
    );
    const all = parts.flatMap((x) => x.segments);
    return ok({ ready: all.every((s) => s.ready), done: all.filter((s) => s.ready).length, total: all.length, parts });
  } catch (e) {
    return fail(e);
  }
}

/** Generate any missing audio (AI text-to-speech) as a background job. */
export async function POST(_req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const t = await getTest(id);
    if (!t || t.skill !== "listening") return ok({ error: "Not a listening test" }, { status: 404 });
    const c = t.content as ListeningContent;
    const job = startJob("audio", `Recording audio for ${t.title}`, async (progress) => {
      const total = c.parts.reduce((a, p) => a + p.segments.length, 0);
      let n = 0;
      for (const part of c.parts) {
        for (const seg of part.segments) {
          progress(`Recording Part ${part.number} (${n + 1}/${total}) — this takes about a minute…`);
          await synthesizeSegment(part.speakers, seg.lines);
          n++;
        }
      }
      return { segments: n };
    });
    return ok({ job });
  } catch (e) {
    return fail(e);
  }
}
