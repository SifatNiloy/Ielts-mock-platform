import "server-only";
import type { z } from "zod";
import { stripNulls } from "./schemas";

/**
 * Gemini client with automatic failover.
 *
 * Order of attempts for every request:
 *   model[0]+key1 → model[0]+key2 → model[1]+key1 → model[1]+key2 → ...
 *
 * - 429 (rate limit / quota): that key+model pair cools down (uses the server's
 *   retryDelay when provided; daily-quota errors cool down for an hour).
 * - 503 / overloaded: the whole model cools down briefly (affects both keys).
 * - 401/403: the key cools down (probably invalid).
 * - Network errors / timeouts: try the next combination.
 * Quotas on the free tier are per model, so walking down the model list
 * multiplies the available capacity.
 */

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

function keys(): string[] {
  return [process.env.GEMINI_API_KEY_1, process.env.GEMINI_API_KEY_2, process.env.GEMINI_API_KEY_3]
    .map((k) => (k ?? "").trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
}

function list(env: string | undefined, fallback: string[]) {
  const v = (env ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return v.length ? v : fallback;
}

export const TEXT_MODELS = () =>
  list(process.env.GEMINI_TEXT_MODELS, ["gemini-3-flash-preview", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"]);
export const FAST_MODELS = () =>
  list(process.env.GEMINI_FAST_MODELS, ["gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-flash-lite-latest", "gemini-3.5-flash"]);
export const TTS_MODELS = () => list(process.env.GEMINI_TTS_MODELS, ["gemini-2.5-flash-preview-tts", "gemini-2.5-pro-preview-tts"]);

// ─── Cooldown & telemetry (in-memory, per server process) ───
interface GeminiState {
  cool: Map<string, number>;
  log: { at: string; model: string; key: number; status: string; ms: number; purpose: string }[];
  counts: Record<string, number>;
}
const g = globalThis as unknown as { __geminiState?: GeminiState };
const state: GeminiState = (g.__geminiState ??= { cool: new Map(), log: [], counts: {} });

function coolKey(model: string, key: number) {
  return `${model}#${key}`;
}
function isCooling(id: string) {
  const until = state.cool.get(id);
  return until != null && until > Date.now();
}
function record(model: string, key: number, status: string, ms: number, purpose: string) {
  state.log.unshift({ at: new Date().toISOString(), model, key: key + 1, status, ms, purpose });
  state.log.length = Math.min(state.log.length, 60);
  const c = `${model}#${key + 1}#${status === "ok" ? "ok" : "err"}`;
  state.counts[c] = (state.counts[c] ?? 0) + 1;
}

export function aiStatus() {
  const now = Date.now();
  const cooling = [...state.cool.entries()]
    .filter(([, until]) => until > now)
    .map(([id, until]) => ({ id: id.replace(/#(\d)$/, (_: string, k: string) => ` (key ${Number(k) + 1})`), secondsLeft: Math.round((until - now) / 1000) }));
  return {
    keysConfigured: keys().length,
    textModels: TEXT_MODELS(),
    fastModels: FAST_MODELS(),
    ttsModels: TTS_MODELS(),
    cooling,
    recent: state.log.slice(0, 25),
    counts: state.counts,
  };
}

export class AIError extends Error {
  constructor(message: string, public details: string[] = []) {
    super(message);
  }
}

interface Part {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

export interface CallOptions {
  models?: string[];
  purpose?: string;
  temperature?: number;
  json?: boolean;
  maxOutputTokens?: number;
  timeoutMs?: number;
  system?: string;
  generationConfig?: Record<string, unknown>;
}

function parseRetryDelay(body: string): number | null {
  const m = body.match(/"retryDelay":\s*"(\d+(?:\.\d+)?)s"/);
  return m ? Math.ceil(parseFloat(m[1]) * 1000) : null;
}

/** Low-level call with failover. Returns the raw response JSON. */
export async function callGemini(parts: Part[] | string, opts: CallOptions = {}): Promise<Record<string, unknown>> {
  const ks = keys();
  if (!ks.length) throw new AIError("No Gemini API key configured. Add GEMINI_API_KEY_1 / GEMINI_API_KEY_2 to .env");
  const models = opts.models ?? TEXT_MODELS();
  const contentParts = typeof parts === "string" ? [{ text: parts }] : parts;

  const body: Record<string, unknown> = {
    contents: [{ role: "user", parts: contentParts }],
    generationConfig: {
      temperature: opts.temperature ?? 0.7,
      ...(opts.maxOutputTokens ? { maxOutputTokens: opts.maxOutputTokens } : {}),
      ...(opts.json ? { responseMimeType: "application/json" } : {}),
      ...(opts.generationConfig ?? {}),
    },
  };
  if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] };

  const errors: string[] = [];
  const combos: { model: string; key: number }[] = [];
  for (const model of models) for (let k = 0; k < ks.length; k++) combos.push({ model, key: k });

  // Prefer combos that aren't cooling down; if everything is cooling, still try them all once.
  const ordered = [
    ...combos.filter((c) => !isCooling(c.model) && !isCooling(coolKey(c.model, c.key)) && !isCooling(`key#${c.key}`)),
    ...combos.filter((c) => isCooling(c.model) || isCooling(coolKey(c.model, c.key)) || isCooling(`key#${c.key}`)),
  ];

  // Transient overloads (503 / timeouts) get up to 3 rounds with backoff before we give up.
  for (let round = 0; round < 3; round++) {
  let sawTransient = false;
  let sawOther = false;
  const skipModels = new Set<string>();
  for (const { model, key } of ordered) {
    if (skipModels.has(model)) continue;
    const started = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 90_000);
    try {
      const res = await fetch(`${BASE}/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": ks[key] },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      const text = await res.text();
      const ms = Date.now() - started;
      if (res.ok) {
        const json = JSON.parse(text);
        const cand = json.candidates?.[0];
        if (!cand?.content?.parts?.length) {
          const reason = cand?.finishReason || json.promptFeedback?.blockReason || "empty response";
          record(model, key, `empty:${reason}`, ms, opts.purpose ?? "");
          errors.push(`${model}/key${key + 1}: ${reason}`);
          continue;
        }
        record(model, key, "ok", ms, opts.purpose ?? "");
        return json;
      }
      const msg = (text.match(/"message":\s*"([^"]+)/)?.[1] ?? text).slice(0, 220);
      record(model, key, String(res.status), ms, opts.purpose ?? "");
      errors.push(`${model}/key${key + 1}: ${res.status} ${msg}`);
      if (res.status !== 503 && res.status !== 500 && res.status !== 502 && res.status !== 504) sawOther = true;
      if (res.status === 429) {
        const daily = /per.?day|PerDay|daily/i.test(text);
        const delay = daily ? 60 * 60_000 : (parseRetryDelay(text) ?? 60_000);
        state.cool.set(coolKey(model, key), Date.now() + delay);
      } else if (res.status === 503 || res.status === 500 || res.status === 502 || res.status === 504) {
        sawTransient = true;
        state.cool.set(model, Date.now() + 30_000); // deprioritise for later requests
        skipModels.add(model); // overloaded model affects both keys
      } else if (res.status === 401 || res.status === 403 || /API_KEY_INVALID|API key (not valid|expired)|PERMISSION_DENIED/i.test(text)) {
        // bad / expired / blocked key: park this key, keep the model for the other key
        state.cool.set(`key#${key}`, Date.now() + 10 * 60_000);
      } else if (res.status === 404 || res.status === 400) {
        // model not available / request not supported by this model → next model
        if (res.status === 404) state.cool.set(model, Date.now() + 60 * 60_000);
        skipModels.add(model);
      }
    } catch (e) {
      const ms = Date.now() - started;
      const m = (e as Error).name === "AbortError" ? "timeout" : (e as Error).message;
      record(model, key, m, ms, opts.purpose ?? "");
      errors.push(`${model}/key${key + 1}: ${m}`);
      sawTransient = true;
      if (m === "timeout") skipModels.add(model);
    } finally {
      clearTimeout(timer);
    }
  }
  // nothing worked this round: if it was only transient overload, back off and retry
  if (!sawTransient || sawOther) break;
  await new Promise((r) => setTimeout(r, round === 0 ? 5000 : 12000));
  }
  throw new AIError(
    "All Gemini keys/models failed (rate limit, quota or outage). Please wait a minute and try again.",
    errors,
  );
}

export function responseText(json: Record<string, unknown>): string {
  const cand = (json.candidates as { content?: { parts?: { text?: string; thought?: boolean }[] } }[])?.[0];
  return (cand?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("");
}

export async function generateText(parts: Part[] | string, opts: CallOptions = {}) {
  return responseText(await callGemini(parts, opts));
}

/** Extract the first JSON object/array from model text (tolerates code fences). */
export function extractJson(text: string): unknown {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) t = fence[1].trim();
  try {
    return JSON.parse(t);
  } catch {
    const start = t.search(/[[{]/);
    const endObj = t.lastIndexOf("}");
    const endArr = t.lastIndexOf("]");
    const end = Math.max(endObj, endArr);
    if (start >= 0 && end > start) {
      const slice = t.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(slice);
    }
    throw new Error("Model did not return JSON");
  }
}

/**
 * Generate JSON validated by a zod schema plus optional semantic checks.
 * On failure the model is shown its errors and asked to fix them.
 */
export async function generateJson<T>(
  prompt: string | Part[],
  schema: z.ZodType<T>,
  opts: CallOptions & { check?: (v: T, isLastAttempt: boolean) => string[]; attempts?: number } = {},
): Promise<T> {
  const attempts = opts.attempts ?? 3;
  let parts: Part[] = typeof prompt === "string" ? [{ text: prompt }] : prompt;
  let lastErr = "";
  for (let i = 0; i < attempts; i++) {
    const text = await generateText(parts, { timeoutMs: 170_000, ...opts, json: true });
    let problems: string[] = [];
    let value: T | undefined;
    try {
      const raw = extractJson(text);
      const parsed = schema.safeParse(stripNulls(raw));
      if (!parsed.success) {
        problems = parsed.error.issues
          .slice(0, 15)
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`);
      } else {
        value = parsed.data;
        problems = opts.check ? opts.check(value, i === attempts - 1) : [];
      }
    } catch (e) {
      problems = [(e as Error).message];
    }
    if (!problems.length && value !== undefined) return value;
    lastErr = problems.join("; ");
    // Ask the model to repair its own output.
    parts = [
      ...(typeof prompt === "string" ? [{ text: prompt }] : prompt),
      {
        text:
          `\n\nYOUR PREVIOUS OUTPUT HAD THESE PROBLEMS:\n- ${problems.join("\n- ")}\n\n` +
          `Previous output (for reference, truncated):\n${text.slice(0, 6000)}\n\n` +
          `Return the COMPLETE corrected JSON only.`,
      },
    ];
  }
  throw new AIError(`AI output failed validation after ${attempts} attempts`, [lastErr]);
}
