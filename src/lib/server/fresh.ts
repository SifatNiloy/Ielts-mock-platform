import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { listTests } from "./db";
import type { ListeningContent, ReadingContent, SpeakingContent, TestRecord, WritingContent } from "../types";

/**
 * Keeps generated tests from repeating. Before generating, we collect every subject the student could already have
 * seen (built-in + previously generated tests). Topic pickers prefer unused topics (least-recently-used if the pool is
 * exhausted), and the prompts tell the model which subjects to avoid.
 */
interface Fresh {
  usedSeeds: string[]; // oldest -> newest
  subjects: string[]; // concrete subjects already covered (passage titles, cue cards, essay topics...)
  chosen: string[]; // seeds picked during this generation
}
const als = new AsyncLocalStorage<Fresh>();

/** Human-readable subjects of an existing test. */
export function subjectsOf(t: TestRecord): string[] {
  try {
    if (t.skill === "reading") return (t.content as ReadingContent).sections.map((s) => s.passage.title);
    if (t.skill === "listening") return (t.content as ListeningContent).parts.map((p) => p.context);
    if (t.skill === "speaking") {
      const c = t.content as SpeakingContent;
      return [c.part2?.topic, c.part3?.theme, ...(c.part1?.topics.map((x) => x.topic) ?? [])].filter(Boolean) as string[];
    }
    return (t.content as WritingContent).tasks.map((task) => {
      const m = task.prompt.match(/topic:\s*([\s\S]{0,140})/i);
      return task.number === 2 ? (m ? m[1] : task.prompt).replace(/\s+/g, " ").trim().slice(0, 130) : (task.visuals?.[0]?.title ?? task.taskType);
    });
  } catch {
    return [];
  }
}

export async function withFreshness<T>(skill: TestRecord["skill"], fn: () => Promise<T>): Promise<{ value: T; seeds: string[] }> {
  const all = (await listTests({ skill })).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const store: Fresh = {
    usedSeeds: all.flatMap((t) => t.seeds ?? []),
    subjects: all.flatMap(subjectsOf),
    chosen: [],
  };
  const value = await als.run(store, fn);
  return { value, seeds: store.chosen };
}

/** Pick a topic nobody has used yet; if all are used, the one used longest ago. */
export function pickFresh<T extends string>(pool: readonly T[]): T {
  const f = als.getStore();
  if (!f) return pool[Math.floor(Math.random() * pool.length)];
  const taken = new Set([...f.usedSeeds, ...f.chosen]);
  const unused = pool.filter((p) => !taken.has(p));
  let choice: T;
  if (unused.length) choice = unused[Math.floor(Math.random() * unused.length)];
  else {
    const last = (p: string) => Math.max(f.chosen.lastIndexOf(p) + 1e6, f.usedSeeds.lastIndexOf(p));
    choice = [...pool].sort((a, b) => last(a) - last(b) || Math.random() - 0.5)[0];
  }
  f.chosen.push(choice);
  return choice;
}

/** Prompt snippet listing subjects the model must not repeat. */
export function avoidText(): string {
  const f = als.getStore();
  if (!f || !f.subjects.length) return "";
  // Short strings, so even a few hundred fit easily in the prompt. Newest first.
  const recent = [...new Set([...f.subjects].reverse())].slice(0, 300);
  return `\nVARIETY: the student already has tests on the subjects below. Choose a clearly DIFFERENT subject, setting, organisation, people and examples — do not repeat or closely resemble any of them. If the topic or context you were given resembles one of them, keep that general type but invent a clearly different specific case:\n${recent.map((s) => `- ${s}`).join("\n")}\n`;
}
