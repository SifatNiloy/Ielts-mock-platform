import { ensureWhisper } from "@/lib/server/whisper";
import { ok } from "@/lib/server/http";

/** Start the local speech-to-text service ahead of a Speaking test so the first answer is transcribed without waiting. */
export async function POST() {
  void ensureWhisper();
  return ok({ ok: true });
}
