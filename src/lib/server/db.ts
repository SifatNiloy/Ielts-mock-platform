import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Attempt, CoachState, Profile, Skill, TestRecord } from "../types";
import { SEED_TESTS } from "@/data/seed";

/**
 * Local file-based persistence. Each record is its own JSON file under ./data,
 * written atomically (temp file + rename). The interface is deliberately small
 * so it can be swapped for Postgres/SQLite when accounts are added.
 */
export const DATA_DIR = path.resolve(process.env.IELTS_DATA_DIR || path.join(process.cwd(), "data"));
const DIRS = {
  tests: path.join(DATA_DIR, "tests"),
  attempts: path.join(DATA_DIR, "attempts"),
  recordings: path.join(DATA_DIR, "recordings"),
  audio: path.join(DATA_DIR, "audio"),
};

let ready: Promise<void> | null = null;
function ensureDirs() {
  ready ??= Promise.all(Object.values(DIRS).map((d) => fs.mkdir(d, { recursive: true }))).then(() => {});
  return ready;
}

export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`;
}

function safeId(id: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("Invalid id");
  return id;
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (e: unknown) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

// Serialise writes per file so concurrent requests can't interleave.
const locks = new Map<string, Promise<unknown>>();
async function writeJson(file: string, data: unknown) {
  await ensureDirs();
  const prev = locks.get(file) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(async () => {
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    const json = JSON.stringify(data, null, 1);
    await fs.writeFile(tmp, json, "utf8");
    // On Windows a rename can fail (EPERM/EBUSY) while another request is reading the target.
    for (let i = 0; ; i++) {
      try {
        await fs.rename(tmp, file);
        return;
      } catch (e) {
        const code = (e as NodeJS.ErrnoException).code;
        if (!["EPERM", "EBUSY", "EACCES"].includes(code ?? "")) throw e;
        if (i >= 10) {
          await fs.writeFile(file, json, "utf8"); // last resort: write in place
          await fs.rm(tmp, { force: true });
          return;
        }
        await new Promise((r) => setTimeout(r, 20 * (i + 1)));
      }
    }
  });
  locks.set(file, next);
  try {
    await next;
  } finally {
    if (locks.get(file) === next) locks.delete(file);
  }
}

async function listDir<T>(dir: string): Promise<T[]> {
  await ensureDirs();
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json"));
  const out = await Promise.all(files.map((f) => readJson<T>(path.join(dir, f)).catch(() => null)));
  return out.filter(Boolean) as T[];
}

// ─── Profile ───
const PROFILE_FILE = path.join(DATA_DIR, "profile.json");
export async function getProfile() {
  await ensureDirs();
  return readJson<Profile>(PROFILE_FILE);
}
export async function saveProfile(p: Profile) {
  await writeJson(PROFILE_FILE, p);
  return p;
}

// ─── Tests ───
export async function listTests(filter?: { skill?: Skill; purpose?: "mock" | "practice" }) {
  const stored = await listDir<TestRecord>(DIRS.tests);
  const all = [...SEED_TESTS, ...stored];
  return all
    .filter((t) => (!filter?.skill || t.skill === filter.skill) && (!filter?.purpose || t.purpose === filter.purpose))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getTest(id: string): Promise<TestRecord | null> {
  const seed = SEED_TESTS.find((t) => t.id === id);
  if (seed) return seed;
  return readJson<TestRecord>(path.join(DIRS.tests, `${safeId(id)}.json`));
}

export async function saveTest(t: TestRecord) {
  await writeJson(path.join(DIRS.tests, `${safeId(t.id)}.json`), t);
  return t;
}

export async function deleteTest(id: string) {
  await fs.rm(path.join(DIRS.tests, `${safeId(id)}.json`), { force: true });
}

// ─── Attempts ───
export async function listAttempts() {
  const all = await listDir<Attempt>(DIRS.attempts);
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getAttempt(id: string) {
  return readJson<Attempt>(path.join(DIRS.attempts, `${safeId(id)}.json`));
}

export async function saveAttempt(a: Attempt) {
  await writeJson(path.join(DIRS.attempts, `${safeId(a.id)}.json`), a);
  return a;
}

/** Read-modify-write an attempt under the file lock. */
const attemptQueues = new Map<string, Promise<unknown>>();
export async function updateAttempt(id: string, fn: (a: Attempt) => Attempt | void | Promise<Attempt | void>) {
  const prev = attemptQueues.get(id) ?? Promise.resolve();
  const run = prev.catch(() => {}).then(async () => {
    const a = await getAttempt(id);
    if (!a) throw new Error("Attempt not found");
    const res = (await fn(a)) ?? a;
    await saveAttempt(res);
    return res;
  });
  attemptQueues.set(id, run);
  try {
    return (await run) as Attempt;
  } finally {
    if (attemptQueues.get(id) === run) attemptQueues.delete(id);
  }
}

export async function deleteAttempt(id: string) {
  await fs.rm(path.join(DIRS.attempts, `${safeId(id)}.json`), { force: true });
  await fs.rm(path.join(DIRS.recordings, safeId(id)), { recursive: true, force: true });
}

// ─── Recordings (speaking) ───
export async function saveRecording(attemptId: string, name: string, data: Buffer) {
  const dir = path.join(DIRS.recordings, safeId(attemptId));
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, safeId(name.replace(/\.wav$/, "")) + ".wav");
  await fs.writeFile(file, data);
  return path.basename(file);
}

export async function readRecording(attemptId: string, name: string) {
  const file = path.join(DIRS.recordings, safeId(attemptId), safeId(name.replace(/\.wav$/, "")) + ".wav");
  return fs.readFile(file);
}

// ─── Cached TTS audio ───
export function audioPath(hash: string) {
  return path.join(DIRS.audio, `${safeId(hash)}.wav`);
}
export async function readAudio(hash: string) {
  try {
    return await fs.readFile(audioPath(hash));
  } catch {
    return null;
  }
}
export async function writeAudio(hash: string, data: Buffer) {
  await ensureDirs();
  await fs.writeFile(audioPath(hash), data);
}

// ─── Coach ───
const COACH_FILE = path.join(DATA_DIR, "coach.json");
export async function getCoach(): Promise<CoachState> {
  await ensureDirs();
  return (await readJson<CoachState>(COACH_FILE)) ?? { chat: [] };
}
export async function saveCoach(c: CoachState) {
  await writeJson(COACH_FILE, c);
  return c;
}

// ─── Maintenance ───
export async function resetAll(keepTests: boolean) {
  await fs.rm(DIRS.attempts, { recursive: true, force: true });
  await fs.rm(DIRS.recordings, { recursive: true, force: true });
  await fs.rm(COACH_FILE, { force: true });
  await fs.rm(PROFILE_FILE, { force: true });
  if (!keepTests) await fs.rm(DIRS.tests, { recursive: true, force: true });
  ready = null;
  await ensureDirs();
}
