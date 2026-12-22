import "server-only";
import { getProfile, listAttempts, listTests, saveTest } from "./db";
import { createMockTest, createPractice } from "./generate";
import { listJobs, startJob, type Job } from "./jobs";
import { synthesizeSegment } from "./tts";
import type { ListeningContent, Module, Skill, TestRecord } from "../types";
import { SKILLS } from "../types";

export interface GenerateOptions {
  kind?: string;
  skill: Skill;
  module: Module;
  focus?: string;
  difficulty?: string;
  topic?: string;
  count?: number;
  withAudio?: boolean;
  /** Keep going if recording the Listening audio fails (it is recorded on first play instead). */
  audioOptional?: boolean;
}

/** Generate one or more tests (the freshness layer keeps each one on a different subject). */
export async function generateTests(o: GenerateOptions, progress: (msg: string) => void) {
  const count = o.kind === "practice" ? 1 : Math.min(10, Math.max(1, Math.floor(o.count ?? 1)));
  const ids: string[] = [];
  let title = "";
  for (let n = 1; n <= count; n++) {
    const prefix = count > 1 ? `Test ${n} of ${count}: ` : "";
    progress(
      prefix +
        (o.skill === "reading" && o.kind !== "practice"
          ? "writing 3 passages and 40 questions (1–3 minutes)…"
          : o.skill === "listening" && o.kind !== "practice"
            ? "writing 4 recordings and 40 questions (1–3 minutes)…"
            : "generating with AI…"),
    );
    const test =
      o.kind === "practice"
        ? await createPractice({ skill: o.skill, module: o.module, focus: o.focus ?? "", difficulty: o.difficulty, topic: o.topic })
        : await createMockTest(o.skill, o.module);
    await saveTest(test);
    ids.push(test.id);
    title = test.title;
    if (o.withAudio && test.skill === "listening") {
      try {
        const c = test.content as ListeningContent;
        const total = c.parts.reduce((a, p) => a + p.segments.length, 0);
        let done = 0;
        for (const part of c.parts)
          for (const seg of part.segments) {
            progress(`${prefix}recording audio ${++done}/${total}…`);
            await synthesizeSegment(part.speakers, seg.lines);
          }
      } catch (e) {
        if (!o.audioOptional) throw e;
        console.warn("[stock] audio not recorded yet:", (e as Error).message);
      }
    }
  }
  return { testId: ids[0], testIds: ids, title, count: ids.length };
}

// ───────────────────────── Auto-stock ─────────────────────────
// Keeps AUTO_STOCK untaken mock tests ready per skill (default 2; 0 turns it off), so a new test is always waiting.
// One background job at a time; after a failure (usually a quota limit) it waits before trying again.

const g = globalThis as unknown as { __stock?: { job?: Job; pausedUntil: number } };
const state = (g.__stock ??= { pausedUntil: 0 });
const PAUSE_AFTER_ERROR = 30 * 60_000;

export function stockTarget() {
  const n = Number(process.env.AUTO_STOCK ?? 2);
  return Number.isFinite(n) ? Math.max(0, Math.min(10, Math.floor(n))) : 2;
}

/** Untaken mock tests per skill for the student's module (Listening and Speaking are the same for both modules). */
export async function untakenCounts(module: Module): Promise<Record<Skill, number>> {
  const [tests, attempts] = await Promise.all([listTests({ purpose: "mock" }), listAttempts()]);
  const used = new Set(attempts.flatMap((a) => a.sections.map((s) => s.testId)));
  const counts = { listening: 0, reading: 0, writing: 0, speaking: 0 } as Record<Skill, number>;
  const fits = (t: TestRecord) => t.skill === "listening" || t.skill === "speaking" || t.module === module;
  for (const t of tests) if (fits(t) && !used.has(t.id)) counts[t.skill]++;
  return counts;
}

export function stockStatus() {
  const j = state.job;
  return { target: stockTarget(), running: j?.status === "running" ? j.label : null, pausedUntil: state.pausedUntil > Date.now() ? new Date(state.pausedUntil).toISOString() : null };
}

/** Top up the stock if needed. Safe to call often: it does nothing while a job runs or after a recent failure. */
export async function ensureStock(): Promise<void> {
  try {
    const target = stockTarget();
    if (!target || state.pausedUntil > Date.now()) return;
    if (state.job?.status === "running") return;
    // Don't compete with a generation the student started themselves.
    if (listJobs().some((j) => j.status === "running" && j.kind === "generate")) return;
    const mod: Module = (await getProfile())?.module === "general" ? "general" : "academic";
    const counts = await untakenCounts(mod);
    const skill = SKILLS.filter((s) => counts[s] < target).sort((a, b) => counts[a] - counts[b])[0];
    if (!skill) return;
    state.job = startJob("stock", `Preparing a fresh ${skill} test`, async (progress) => {
      try {
        return await generateTests({ kind: "mock", skill, module: mod, count: 1, withAudio: skill === "listening", audioOptional: true }, progress);
      } catch (e) {
        state.pausedUntil = Date.now() + PAUSE_AFTER_ERROR;
        throw e;
      } finally {
        setTimeout(() => void ensureStock(), 5_000); // next skill, if any is still short
      }
    });
  } catch (e) {
    console.error("[stock]", e);
  }
}
