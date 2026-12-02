import { aiStatus, callGemini, FAST_MODELS } from "@/lib/server/gemini";
import { fail, ok } from "@/lib/server/http";
import { resetAll } from "@/lib/server/db";
import { whisperHealth } from "@/lib/server/whisper";
import { body } from "@/lib/server/http";

export async function GET(req: Request) {
  try {
    const ping = new URL(req.url).searchParams.get("ping") === "1";
    let pingResult: { ok: boolean; message: string } | undefined;
    if (ping) {
      try {
        await callGemini("Reply with the single word: ok", { purpose: "ping", maxOutputTokens: 16, temperature: 0, models: FAST_MODELS(), timeoutMs: 20_000 });
        pingResult = { ok: true, message: "AI is reachable." };
      } catch (e) {
        pingResult = { ok: false, message: (e as Error).message + " " + ((e as { details?: string[] }).details ?? []).join(" | ") };
      }
    }
    return ok({ ...aiStatus(), ping: pingResult, whisper: await whisperHealth() });
  } catch (e) {
    return fail(e);
  }
}

/** Danger zone: { reset: true, keepTests: boolean } */
export async function POST(req: Request) {
  try {
    const b = await body<{ reset?: boolean; keepTests?: boolean }>(req);
    if (b.reset) {
      await resetAll(b.keepTests !== false);
      return ok({ ok: true });
    }
    return ok({ error: "Bad request" }, { status: 400 });
  } catch (e) {
    return fail(e);
  }
}
