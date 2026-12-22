import "server-only";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, openSync } from "node:fs";
import path from "node:path";
import type { SpeechMetrics } from "../types";

/**
 * Local Whisper (faster-whisper) client. The Python service in ./whisper keeps the model loaded on the GPU;
 * we start it on demand and talk to it over localhost HTTP. If it is unavailable the caller falls back to Gemini.
 */
const PORT = process.env.WHISPER_PORT || "8765";
const URL_BASE = process.env.WHISPER_URL || `http://127.0.0.1:${PORT}`;
const ROOT = process.cwd();
const PY = path.join(ROOT, "whisper", ".venv", "Scripts", "python.exe");
const PY_UNIX = path.join(ROOT, "whisper", ".venv", "bin", "python");

export interface WhisperWord {
  w: string;
  s: number;
  e: number;
  /** Word probability; not every engine provides it. */
  p?: number;
}
export interface WhisperResult {
  text: string;
  words: WhisperWord[];
  duration: number;
  elapsed: number;
  model: string;
  device: string;
}
export interface WhisperHealth {
  ok: boolean;
  loading?: boolean;
  error?: string | null;
  model?: string;
  device?: string;
  compute?: string;
  loaded_in?: number | null;
  reachable: boolean;
  enabled: boolean;
}

const g = globalThis as unknown as { __whisperProc?: ChildProcess; __whisperStarting?: Promise<WhisperHealth> };

export function whisperEnabled() {
  return process.env.WHISPER_ENABLED !== "0" && (existsSync(PY) || existsSync(PY_UNIX) || !!process.env.WHISPER_URL);
}

export async function whisperHealth(timeoutMs = 1500): Promise<WhisperHealth> {
  const enabled = whisperEnabled();
  try {
    const res = await fetch(`${URL_BASE}/health`, { signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    const j = (await res.json()) as Omit<WhisperHealth, "reachable" | "enabled">;
    return { ...j, reachable: true, enabled };
  } catch {
    return { ok: false, reachable: false, enabled };
  }
}

function spawnService() {
  if (g.__whisperProc && g.__whisperProc.exitCode === null) return;
  const py = existsSync(PY) ? PY : existsSync(PY_UNIX) ? PY_UNIX : null;
  if (!py) return;
  const logDir = path.join(ROOT, "data");
  mkdirSync(logDir, { recursive: true });
  const log = openSync(path.join(logDir, "whisper.log"), "a");
  const child = spawn(py, [path.join(ROOT, "whisper", "server.py")], {
    cwd: ROOT,
    env: { ...process.env, PYTHONUNBUFFERED: "1", PYTHONIOENCODING: "utf-8" },
    stdio: ["ignore", log, log],
    windowsHide: true,
  });
  child.on("exit", () => {
    if (g.__whisperProc === child) g.__whisperProc = undefined;
  });
  g.__whisperProc = child;
}

/** Make sure the service is up and the model is loaded (starts it if needed). Resolves with its health. */
export function ensureWhisper(maxWaitMs = 180_000): Promise<WhisperHealth> {
  if (g.__whisperStarting) return g.__whisperStarting;
  g.__whisperStarting = (async () => {
    try {
      let h = await whisperHealth();
      if (!h.enabled) return h;
      if (!h.reachable) spawnService();
      const until = Date.now() + maxWaitMs;
      while (Date.now() < until) {
        h = await whisperHealth(3000);
        if (h.ok) return h;
        if (h.reachable && !h.loading) return h; // loaded failed
        if (!h.reachable && !g.__whisperProc && Date.now() - (until - maxWaitMs) > 5000) return h; // couldn't start
        await new Promise((r) => setTimeout(r, 1000));
      }
      return h;
    } finally {
      setTimeout(() => (g.__whisperStarting = undefined), 500);
    }
  })();
  return g.__whisperStarting;
}

export async function transcribeWav(wav: Buffer): Promise<WhisperResult> {
  const res = await fetch(`${URL_BASE}/transcribe?language=en`, {
    method: "POST",
    headers: { "Content-Type": "audio/wav" },
    body: new Uint8Array(wav),
    signal: AbortSignal.timeout(240_000),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`Whisper: ${j.error ?? res.status}`);
  return j as WhisperResult;
}

// ───────────────────────── speech metrics ─────────────────────────
const FILLERS = new Set(["um", "umm", "uh", "uhh", "er", "erm", "ah", "hmm", "mm", "mmm", "uhm"]);
const norm = (w: string) => w.toLowerCase().replace(/[^a-z']/g, "");

/** Objective fluency / clarity evidence derived from word timestamps. */
export function speechMetrics(words: WhisperWord[], duration: number, fallbackConfidence?: number): SpeechMetrics {
  const tokens = words.map((w) => ({ ...w, n: norm(w.w) })).filter((w) => w.n);
  const fillers = tokens.filter((t) => FILLERS.has(t.n)).length;
  const content = tokens.filter((t) => !FILLERS.has(t.n));
  const wordCount = content.length;

  let pauses = 0;
  let longPauses = 0;
  let longest = 0;
  let pauseTotal = 0;
  for (let i = 1; i < tokens.length; i++) {
    const gap = tokens[i].s - tokens[i - 1].e;
    if (gap >= 0.5) {
      pauses++;
      pauseTotal += gap;
      longest = Math.max(longest, gap);
      if (gap >= 1.5) longPauses++;
    }
  }
  let repeats = 0;
  for (let i = 1; i < content.length; i++) if (content[i].n === content[i - 1].n && content[i].n.length > 1) repeats++;

  const speakingTime = tokens.length ? tokens[tokens.length - 1].e - tokens[0].s : 0;
  const scored = content.filter((t) => t.p != null) as (typeof content[number] & { p: number })[];
  const unclear = scored.filter((t) => t.p < 0.5 && t.n.length > 2).map((t) => t.w.replace(/[^\w'-]/g, ""));
  return {
    words: wordCount,
    durationSec: Math.round(duration),
    wpm: speakingTime > 1 ? Math.round((wordCount / speakingTime) * 60) : 0,
    pauses,
    longPauses,
    longestPauseSec: Math.round(longest * 10) / 10,
    pauseRatio: speakingTime > 0 ? Math.round((pauseTotal / speakingTime) * 100) / 100 : 0,
    fillers,
    repeats,
    avgConfidence: scored.length ? Math.round((scored.reduce((a, t) => a + t.p, 0) / scored.length) * 100) / 100 : (fallbackConfidence ?? 0),
    unclearWords: [...new Set(unclear)].slice(0, 12),
  };
}

export function mergeMetrics(list: SpeechMetrics[]): SpeechMetrics {
  const sum = (f: (m: SpeechMetrics) => number) => list.reduce((a, m) => a + f(m), 0);
  const words = sum((m) => m.words);
  const speaking = list.reduce((a, m) => a + (m.wpm ? (m.words / m.wpm) * 60 : 0), 0);
  return {
    words,
    durationSec: sum((m) => m.durationSec),
    wpm: speaking > 0 ? Math.round((words / speaking) * 60) : 0,
    pauses: sum((m) => m.pauses),
    longPauses: sum((m) => m.longPauses),
    longestPauseSec: Math.max(0, ...list.map((m) => m.longestPauseSec)),
    pauseRatio: list.length ? Math.round((sum((m) => m.pauseRatio) / list.length) * 100) / 100 : 0,
    fillers: sum((m) => m.fillers),
    repeats: sum((m) => m.repeats),
    avgConfidence: words ? Math.round((list.reduce((a, m) => a + m.avgConfidence * m.words, 0) / words) * 100) / 100 : 0,
    unclearWords: [...new Set(list.flatMap((m) => m.unclearWords))].slice(0, 15),
  };
}
