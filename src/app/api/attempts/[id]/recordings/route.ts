import { saveRecording, updateAttempt } from "@/lib/server/db";
import { prepareRecording } from "@/lib/server/attempts";
import { fail, ok, type Ctx } from "@/lib/server/http";

/** Upload one speaking answer (WAV). multipart: file, section, part, index, question, durationSec */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return ok({ error: "file required" }, { status: 400 });
    const section = Number(form.get("section") ?? 0);
    const part = Number(form.get("part") ?? 1);
    const index = Number(form.get("index") ?? 0);
    const question = String(form.get("question") ?? "");
    const durationSec = Number(form.get("durationSec") ?? 0);
    const name = `s${section}-p${part}-q${index}`;
    const buf = Buffer.from(await file.arrayBuffer());
    const stored = await saveRecording(id, name, buf);
    await updateAttempt(id, (a) => {
      const s = a.sections[section];
      s.recordings = (s.recordings ?? []).filter((r) => !(r.part === part && r.index === index));
      s.recordings.push({ part, index, question, file: stored, durationSec });
      s.recordings.sort((x, y) => x.part - y.part || x.index - y.index);
    });
    if (durationSec >= 1) prepareRecording(id, section, part, index, buf);
    return ok({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
