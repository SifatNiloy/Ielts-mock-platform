import "server-only";
import crypto from "node:crypto";
import { callGemini, TTS_MODELS } from "./gemini";
import { readAudio, writeAudio } from "./db";
import type { ListeningLine, Speaker } from "../types";

const FEMALE = ["Kore", "Aoede", "Leda", "Callirrhoe", "Despina", "Erinome", "Autonoe", "Laomedeia", "Achernar", "Gacrux", "Sulafat", "Vindemiatrix"];
const MALE = ["Charon", "Puck", "Orus", "Fenrir", "Iapetus", "Algieba", "Enceladus", "Schedar", "Rasalgethi", "Alnilam", "Sadaltager", "Achird"];

function voiceFor(sp: Speaker, used: Set<string>): string {
  const pool = sp.gender === "female" ? FEMALE : MALE;
  // deterministic but varied by name
  let h = 0;
  for (const ch of sp.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  for (let i = 0; i < pool.length; i++) {
    const v = pool[(h + i) % pool.length];
    if (!used.has(v)) {
      used.add(v);
      return v;
    }
  }
  return pool[h % pool.length];
}

function pcmToWav(pcm: Buffer, sampleRate = 24000, channels = 1, bits = 16): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bits) / 8;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE((channels * bits) / 8, 32);
  header.writeUInt16LE(bits, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function safeName(name: string) {
  return name.replace(/[^A-Za-z]/g, "") || "Speaker";
}

export function ttsHash(speakers: Speaker[], lines: ListeningLine[]) {
  return crypto
    .createHash("sha1")
    .update(JSON.stringify({ v: 2, s: speakers.map((s) => [s.id, s.name, s.gender, s.accent]), l: lines }))
    .digest("hex")
    .slice(0, 24);
}

/**
 * Synthesize one stretch of listening audio (≤ 2 voices) and cache it as WAV.
 * Returns the cache hash; the audio is served from /api/audio/<hash>.
 */
export async function synthesizeSegment(speakers: Speaker[], lines: ListeningLine[]): Promise<string> {
  const hash = ttsHash(speakers, lines);
  if (await readAudio(hash)) return hash;

  const present = speakers.filter((s) => lines.some((l) => l.speaker === s.id));
  if (present.length === 0) throw new Error("No speakers in segment");
  if (present.length > 2) throw new Error("Gemini TTS supports at most 2 speakers per segment");

  const used = new Set<string>();
  const names = new Map(present.map((s) => [s.id, safeName(s.name.split(" ")[0])]));
  // Guarantee unique speaker labels
  if (present.length === 2 && names.get(present[0].id) === names.get(present[1].id)) {
    names.set(present[1].id, names.get(present[1].id) + "Two");
  }

  const direction =
    present.length === 1
      ? `Read the following as ${present[0].name}, a ${present[0].gender} speaker with a natural ${present[0].accent} English accent` +
        `${present[0].role ? ` (${present[0].role})` : ""}. Speak at a natural, clear pace like a recorded IELTS listening test. Do not read the speaker label.`
      : `TTS the following conversation for an IELTS listening test recording. Natural, clear, unhurried conversational pace. ` +
        present.map((s) => `${names.get(s.id)} speaks with a ${s.accent} English accent${s.role ? ` (${s.role})` : ""}.`).join(" ");

  const script =
    present.length === 1 ? lines.map((l) => l.text).join("\n") : lines.map((l) => `${names.get(l.speaker)}: ${l.text}`).join("\n");

  const speechConfig =
    present.length === 1
      ? { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceFor(present[0], used) } } }
      : {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: present.map((s) => ({
              speaker: names.get(s.id),
              voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceFor(s, used) } },
            })),
          },
        };

  const json = await callGemini(`${direction}\n\n${script}`, {
    models: TTS_MODELS(),
    purpose: "tts",
    timeoutMs: 180_000,
    temperature: 1,
    generationConfig: { responseModalities: ["AUDIO"], speechConfig },
  });
  const part = (json.candidates as { content: { parts: { inlineData?: { data: string; mimeType: string } }[] } }[])[0]
    .content.parts.find((p) => p.inlineData);
  if (!part?.inlineData) throw new Error("TTS returned no audio");
  const rate = Number(part.inlineData.mimeType.match(/rate=(\d+)/)?.[1] ?? 24000);
  const wav = pcmToWav(Buffer.from(part.inlineData.data, "base64"), rate);
  await writeAudio(hash, wav);
  return hash;
}
