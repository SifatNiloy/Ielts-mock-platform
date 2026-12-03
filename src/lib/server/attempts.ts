import "server-only";
import { getAttempt, getTest, newId, readRecording, saveAttempt, updateAttempt } from "./db";
import { assessSpeaking, assessWriting, type AudioClip } from "./assess";
import { ensureWhisper, speechMetrics, transcribeWav } from "./whisper";
import { listeningBand, overallBand, readingBand } from "../bands";
import { markGroups } from "../scoring";
import type {
  Attempt,
  AttemptSection,
  ListeningContent,
  Module,
  ReadingContent,
  Skill,
  SpeakingContent,
  WritingContent,
} from "../types";

export async function createAttempt(input: {
  kind: Attempt["kind"];
  mode?: Attempt["mode"];
  module: Module;
  title?: string;
  sections: { skill: Skill; testId: string }[];
}): Promise<Attempt> {
  for (const s of input.sections) {
    const t = await getTest(s.testId);
    if (!t) throw new Error(`Test ${s.testId} not found`);
    if (t.skill !== s.skill) throw new Error(`Test ${s.testId} is not a ${s.skill} test`);
  }
  const a: Attempt = {
    id: newId("att"),
    kind: input.kind,
    mode: input.mode ?? (input.kind === "practice" ? "practice" : "exam"),
    module: input.module,
    title:
      input.title ??
      (input.kind === "full" ? "Full IELTS mock test" : input.kind === "section" ? `${cap(input.sections[0].skill)} test` : `${cap(input.sections[0].skill)} practice`),
    createdAt: new Date().toISOString(),
    status: "in_progress",
    currentSection: 0,
    sections: input.sections.map((s) => ({ ...s, status: "pending" as const })),
  };
  return saveAttempt(a);
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Autosave progress without submitting. */
export async function saveProgress(
  id: string,
  index: number,
  patch: Pick<AttemptSection, "answers" | "flags" | "writing" | "timeSpentSec">,
) {
  return updateAttempt(id, (a) => {
    const s = a.sections[index];
    // Only startSection() may start the clock; a save must never do it.
    if (!s || s.status !== "in_progress") return a;
    Object.assign(s, patch);
  });
}

export async function startSection(id: string, index: number) {
  return updateAttempt(id, (a) => {
    const s = a.sections[index];
    if (s && s.status === "pending") {
      s.status = "in_progress";
      s.startedAt = new Date().toISOString();
    }
    a.currentSection = index;
  });
}

function finalize(a: Attempt) {
  const next = a.sections.findIndex((s) => s.status === "pending" || s.status === "in_progress");
  a.currentSection = next === -1 ? a.sections.length - 1 : next;
  if (a.sections.every((s) => s.status === "completed")) {
    a.status = "completed";
    a.completedAt = new Date().toISOString();
    if (a.kind === "full") {
      const bands = a.sections.map((s) => s.result?.band ?? null);
      a.overallBand = bands.every((b) => b != null) ? overallBand(bands as number[]) : null;
    }
  }
}

/**
 * Submit a section. Listening/Reading are marked instantly; Writing/Speaking
 * are marked by the AI examiner in the background (status "scoring").
 */
export async function submitSection(
  id: string,
  index: number,
  payload: Pick<AttemptSection, "answers" | "flags" | "writing" | "timeSpentSec">,
): Promise<Attempt> {
  const attempt = await getAttempt(id);
  if (!attempt) throw new Error("Attempt not found");
  const sec = attempt.sections[index];
  if (!sec) throw new Error("Section not found");
  if (sec.status === "completed" || sec.status === "scoring") return attempt;
  const test = await getTest(sec.testId);
  if (!test) throw new Error("Test not found");

  if (sec.skill === "listening" || sec.skill === "reading") {
    return updateAttempt(id, (a) => {
      const s = a.sections[index];
      Object.assign(s, payload);
      const answers = s.answers ?? {};
      const items =
        s.skill === "listening"
          ? (test.content as ListeningContent).parts.flatMap((p) => markGroups(p.groups, answers, p.number))
          : (test.content as ReadingContent).sections.flatMap((x) => markGroups(x.groups, answers, x.number));
      const raw = items.filter((i) => i.correct).length;
      const isFull = items.length >= 40;
      const band = isFull ? (s.skill === "listening" ? listeningBand(raw) : readingBand(raw, a.module)) : null;
      s.result = { band, raw, total: items.length, items };
      s.status = "completed";
      s.completedAt = new Date().toISOString();
      finalize(a);
    });
  }

  const updated = await updateAttempt(id, (a) => {
    const s = a.sections[index];
    Object.assign(s, payload);
    s.status = "scoring";
    s.error = undefined;
    s.completedAt = new Date().toISOString();
    finalize(a);
  });
  void scoreInBackground(id, index);
  return updated;
}

const g = globalThis as unknown as { __scoring?: Set<string>; __transcribing?: Map<string, { token: symbol; run: Promise<void> }> };
const active = (g.__scoring ??= new Set());
const transcribing = (g.__transcribing ??= new Map());

/** Transcribe one speaking answer with local Whisper as soon as it is uploaded, so marking starts with transcripts ready. */
export function prepareRecording(id: string, section: number, part: number, index: number, wav: Buffer) {
  const key = `${id}:${section}:${part}:${index}`;
  const token = Symbol();
  const run = (async () => {
    try {
      const health = await ensureWhisper();
      if (!health.ok) return;
      const r = await transcribeWav(wav);
      const metrics = speechMetrics(r.words, r.duration);
      // A re-recorded answer replaces this one; drop a stale result.
      if (transcribing.get(key)?.token !== token) return;
      await updateAttempt(id, (a) => {
        const rec = a.sections[section]?.recordings?.find((x) => x.part === part && x.index === index);
        if (rec) {
          rec.transcript = r.text;
          rec.metrics = metrics;
        }
      });
    } catch (e) {
      console.error("[whisper] background transcription failed:", (e as Error).message);
    } finally {
      if (transcribing.get(key)?.token === token) transcribing.delete(key);
    }
  })();
  transcribing.set(key, { token, run });
}

async function settleTranscriptions(id: string) {
  await Promise.all([...transcribing].filter(([k]) => k.startsWith(`${id}:`)).map(([, v]) => v.run));
}
export function isScoringActive(id: string, index: number) {
  return active.has(`${id}:${index}`);
}

export async function scoreInBackground(id: string, index: number) {
  const key = `${id}:${index}`;
  if (active.has(key)) return;
  active.add(key);
  try {
    const attempt = await getAttempt(id);
    if (!attempt) return;
    const sec = attempt.sections[index];
    const test = await getTest(sec.testId);
    if (!test) throw new Error("Test not found");

    if (sec.skill === "writing") {
      const writing = await assessWriting(attempt.module, test.content as WritingContent, sec.writing ?? {});
      await updateAttempt(id, (a) => {
        a.sections[index].result = { band: writing.band, writing };
        a.sections[index].status = "completed";
        finalize(a);
      });
    } else if (sec.skill === "speaking") {
      await settleTranscriptions(id);
      const fresh = (await getAttempt(id))?.sections[index] ?? sec;
      const clips: AudioClip[] = [];
      for (const rec of fresh.recordings ?? []) {
        try {
          const buf = await readRecording(id, rec.file);
          clips.push({ rec, base64: buf.toString("base64"), mime: "audio/wav" });
        } catch {
          clips.push({ rec: { ...rec, durationSec: 0 }, base64: "", mime: "audio/wav" });
        }
      }
      const speaking = await assessSpeaking(test.content as SpeakingContent, clips);
      await updateAttempt(id, (a) => {
        a.sections[index].result = { band: speaking.band, speaking };
        a.sections[index].status = "completed";
        finalize(a);
      });
    }
  } catch (e) {
    console.error("[scoring]", e);
    const details = (e as { details?: string[] }).details;
    await updateAttempt(id, (a) => {
      a.sections[index].status = "error";
      a.sections[index].error = `${(e as Error).message}${details?.length ? `\n${details.slice(0, 4).join("\n")}` : ""}`;
    }).catch(() => {});
  } finally {
    active.delete(key);
  }
}

export async function retryScoring(id: string, index: number) {
  await updateAttempt(id, (a) => {
    a.sections[index].status = "scoring";
    a.sections[index].error = undefined;
  });
  void scoreInBackground(id, index);
}
