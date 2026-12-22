import "server-only";
import { ensureWhisper, transcribeWav, type WhisperWord } from "./whisper";

/**
 * Speech-to-text for Speaking answers. Order: Groq (hosted Whisper large-v3, fast, no GPU needed) →
 * local faster-whisper (if a GPU/venv is set up) → throw, so the caller falls back to Gemini.
 */
export type SttEngine = "groq" | "whisper";
export interface SttResult {
  text: string;
  words: WhisperWord[];
  duration: number;
  engine: SttEngine;
  /** Mean segment confidence, used when the engine has no per-word probabilities. */
  confidence?: number;
}

const VERBATIM_PROMPT = "Umm, well, I think, uh, it's like... you know, I mean, er, yeah. So, so basically, um, I-I was going to say...";
const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const groqModel = () => process.env.GROQ_STT_MODEL || "whisper-large-v3";
const groqKeys = () =>
  [process.env.GROQ_API_KEY_1, process.env.GROQ_API_KEY_2, process.env.GROQ_API_KEY]
    .map((k) => k?.trim())
    .filter((k, i, a): k is string => !!k && a.indexOf(k) === i);

const g = globalThis as unknown as { __groqCooldown?: Map<string, number> };
const cooldown = (g.__groqCooldown ??= new Map());

export function groqConfigured() {
  return process.env.GROQ_STT_ENABLED !== "0" && groqKeys().length > 0;
}

interface GroqVerbose {
  text: string;
  duration?: number;
  words?: { word: string; start: number; end: number }[];
  segments?: { start: number; end: number; text: string; avg_logprob: number; no_speech_prob: number }[];
}

async function groqTranscribe(wav: Buffer): Promise<SttResult> {
  const keys = groqKeys().filter((k) => (cooldown.get(k) ?? 0) < Date.now());
  if (!keys.length) throw new Error("Groq: all keys cooling down");
  let last = "";
  for (const key of keys) {
    const fd = new FormData();
    fd.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "answer.wav");
    fd.append("model", groqModel());
    fd.append("language", "en");
    fd.append("temperature", "0");
    fd.append("prompt", VERBATIM_PROMPT);
    fd.append("response_format", "verbose_json");
    fd.append("timestamp_granularities[]", "word");
    fd.append("timestamp_granularities[]", "segment");
    let res: Response;
    try {
      res = await fetch(GROQ_URL, { method: "POST", body: fd, headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(60_000) });
    } catch (e) {
      last = (e as Error).message;
      continue;
    }
    if (res.ok) return fromGroq((await res.json()) as GroqVerbose);
    const body = await res.text().catch(() => "");
    last = `${res.status} ${body.slice(0, 200)}`;
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after")) || 60;
      cooldown.set(key, Date.now() + Math.min(wait, 3600) * 1000);
    } else if (res.status === 401 || res.status === 403) {
      cooldown.set(key, Date.now() + 10 * 60_000);
    } else if (res.status < 500) break; // a bad request will fail on every key
  }
  throw new Error(`Groq: ${last}`);
}

function fromGroq(j: GroqVerbose): SttResult {
  // Drop segments that are likely hallucinated over silence (same rule as the local service).
  const segs = (j.segments ?? []).filter((s) => !(s.no_speech_prob > 0.85 && s.avg_logprob < -1));
  const inKept = (t: number) => !j.segments?.length || segs.some((s) => t >= s.start - 0.05 && t <= s.end + 0.05);
  const words = (j.words ?? []).filter((w) => inKept(w.start)).map((w) => ({ w: w.word.trim(), s: w.start, e: w.end }));
  const span = segs.reduce((a, s) => a + (s.end - s.start), 0);
  return {
    text: (j.segments?.length ? segs.map((s) => s.text.trim()).join(" ") : j.text).trim(),
    words,
    duration: j.duration ?? 0,
    engine: "groq",
    confidence: span > 0 ? Math.round((segs.reduce((a, s) => a + Math.exp(s.avg_logprob) * (s.end - s.start), 0) / span) * 100) / 100 : undefined,
  };
}

async function localTranscribe(wav: Buffer): Promise<SttResult> {
  const health = await ensureWhisper();
  if (!health.ok) throw new Error(`Local Whisper unavailable${health.error ? `: ${health.error}` : ""}`);
  const r = await transcribeWav(wav);
  return { text: r.text, words: r.words, duration: r.duration, engine: "whisper" };
}

export async function transcribe(wav: Buffer): Promise<SttResult> {
  const errors: string[] = [];
  if (groqConfigured()) {
    try {
      return await groqTranscribe(wav);
    } catch (e) {
      errors.push((e as Error).message);
    }
  }
  try {
    return await localTranscribe(wav);
  } catch (e) {
    errors.push((e as Error).message);
  }
  throw new Error(errors.join(" | "));
}
