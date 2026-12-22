import "server-only";
import { generateJson } from "./gemini";
import { SpeakingAssessS, SpeakingTranscribeS, WritingAssessS } from "./schemas";
import { SPEAKING, WRITING_T1_ACADEMIC, WRITING_T1_GENERAL, WRITING_T2 } from "../descriptors";
import { clampBand, roundDownHalf, writingBand } from "../bands";
import { countWords } from "../scoring";
import { mergeMetrics, speechMetrics } from "./whisper";
import { transcribe } from "./stt";
import type {
  Module,
  Recording,
  SpeakingAssessment,
  SpeakingContent,
  SpeechMetrics,
  WritingAssessment,
  WritingContent,
  WritingTask,
  WritingTaskAssessment,
} from "../types";

const EXAMINER_SYSTEM = `You are a certified, highly experienced IELTS examiner. You mark strictly and consistently according to the official public band descriptors — never inflate scores to be kind. Each criterion receives a WHOLE band (0-9) exactly like a real examiner.

CALIBRATION (very important): real IELTS candidates average about band 6.0-6.5 and Band 8-9 is rare. LLM graders tend to be too generous, so you must be conservative: before scoring, list the concrete weaknesses you find for each criterion (errors, imprecise or repeated vocabulary, lack of complex structures, missing overview, underdeveloped ideas, mechanical linking, unclear position). Band 9 requires essentially flawless, native-like control with NO noticeable weaknesses; Band 8 requires only rare, non-systematic errors and very precise, natural, flexible language. A competent, clear, mostly accurate answer with a few errors per paragraph and some generic vocabulary is Band 6.5-7, not 8. When torn between two bands, choose the lower. Your feedback is specific, quotes the candidate's own words, and is written for a student preparing for the real test.`;

function describeVisuals(task: WritingTask) {
  if (!task.visuals?.length) return "";
  return `\nDATA SHOWN IN THE VISUAL (for checking accuracy):\n${JSON.stringify(task.visuals)}\n`;
}

function emptyTask(task: WritingTask, text: string): WritingTaskAssessment {
  const c = { band: 0, comment: "No answer submitted." };
  return {
    taskNumber: task.number,
    wordCount: countWords(text),
    band: 0,
    criteria: { taskResponse: c, coherenceCohesion: c, lexicalResource: c, grammaticalRange: c },
    examinerComment: "No response (or too little to assess) was submitted for this task.",
    strengths: [],
    improvements: ["Always attempt both tasks — an unanswered task scores 0 and Task 2 counts double."],
    errors: [],
    vocabularyUpgrades: [],
    improvedVersion: "",
  };
}

export async function assessWritingTask(module: Module, task: WritingTask, text: string): Promise<WritingTaskAssessment> {
  const wc = countWords(text);
  if (wc < 20) return emptyTask(task, text);
  const descriptors = task.number === 2 ? WRITING_T2 : module === "general" ? WRITING_T1_GENERAL : WRITING_T1_ACADEMIC;
  const prompt = `Assess this IELTS ${module === "general" ? "General Training" : "Academic"} Writing Task ${task.number} response.

TASK (${task.taskType}):
${task.prompt}
${describeVisuals(task)}
CANDIDATE RESPONSE (${wc} words; minimum ${task.minWords}):
"""
${text}
"""

BAND DESCRIPTORS:
${descriptors}

Instructions:
- Give each of the four criteria a whole band 0-9, with a 2-4 sentence justification that cites evidence from the response.${task.number === 1 ? " For Task 1 the first criterion is Task Achievement: check the overview, key features, accuracy of data and comparisons." : " For Task 2 the first criterion is Task Response: check position, development, relevance and conclusion."}
- Apply under-length penalties (fewer than ${task.minWords} words) and penalise memorised/off-topic material.
- "errors": up to 12 of the most important errors, quoting the original phrase exactly, the corrected version, a short explanation and a category (grammar | vocabulary | spelling | punctuation | collocation | coherence | task).
- "vocabularyUpgrades": up to 8 plain/repetitive words or phrases with more precise, natural alternatives.
- "improvedVersion": rewrite the candidate's response at Band 8.5-9 level, keeping their ideas and structure where possible (this is a learning model, so make it natural and not over-complicated).
- "strengths" and "improvements": 3-5 concrete bullet points each; improvements must be actionable ("Add a clear overview sentence summarising the two main trends", not "improve coherence").

Return ONLY JSON:
{"criteria": {"taskResponse": {"band": 6, "comment": "..."}, "coherenceCohesion": {...}, "lexicalResource": {...}, "grammaticalRange": {...}},
 "examinerComment": "overall 3-4 sentence summary",
 "strengths": ["..."], "improvements": ["..."],
 "errors": [{"original": "...", "correction": "...", "explanation": "...", "category": "grammar"}],
 "vocabularyUpgrades": [{"original": "...", "better": "..."}],
 "improvedVersion": "..."}`;

  const r = await generateJson(prompt, WritingAssessS, {
    system: EXAMINER_SYSTEM,
    temperature: 0.2,
    purpose: `writing-t${task.number}-assess`,
  });
  const crit = {
    taskResponse: { ...r.criteria.taskResponse, band: Math.round(clampBand(r.criteria.taskResponse.band)) },
    coherenceCohesion: { ...r.criteria.coherenceCohesion, band: Math.round(clampBand(r.criteria.coherenceCohesion.band)) },
    lexicalResource: { ...r.criteria.lexicalResource, band: Math.round(clampBand(r.criteria.lexicalResource.band)) },
    grammaticalRange: { ...r.criteria.grammaticalRange, band: Math.round(clampBand(r.criteria.grammaticalRange.band)) },
  };
  const avg = (crit.taskResponse.band + crit.coherenceCohesion.band + crit.lexicalResource.band + crit.grammaticalRange.band) / 4;
  return {
    taskNumber: task.number,
    wordCount: wc,
    band: roundDownHalf(avg),
    criteria: crit,
    examinerComment: r.examinerComment,
    strengths: r.strengths,
    improvements: r.improvements,
    errors: r.errors,
    vocabularyUpgrades: r.vocabularyUpgrades,
    improvedVersion: r.improvedVersion,
  };
}

export async function assessWriting(module: Module, content: WritingContent, answers: Record<string, string>): Promise<WritingAssessment> {
  const tasks: WritingTaskAssessment[] = [];
  for (const t of content.tasks) tasks.push(await assessWritingTask(module, t, answers[t.number] ?? ""));
  const t1 = tasks.find((t) => t.taskNumber === 1)?.band ?? null;
  const t2 = tasks.find((t) => t.taskNumber === 2)?.band ?? null;
  return { band: writingBand(t1, t2) ?? 0, tasks };
}

// ───────────────────────── Speaking ─────────────────────────
export interface AudioClip {
  rec: Recording;
  base64: string;
  mime: string;
}

const MAX_B64_PER_CALL = 13_000_000; // keep requests well under the 20MB inline limit

export async function assessSpeaking(content: SpeakingContent, clips: AudioClip[]): Promise<SpeakingAssessment> {
  const answered = clips.filter((c) => c.rec.durationSec >= 1);
  if (!answered.length) {
    const c = { band: 0, comment: "No speech was recorded." };
    return {
      band: 0,
      criteria: { fluencyCoherence: c, lexicalResource: c, grammaticalRange: c, pronunciation: c },
      examinerComment: "No answers were recorded. Check your microphone permissions and try again.",
      strengths: [],
      improvements: ["Make sure your microphone works using the mic check before the test."],
      errors: [],
      pronunciationNotes: [],
      transcript: clips.map((c) => ({ part: c.rec.part, question: c.rec.question, answer: "", durationSec: 0 })),
      modelAnswers: [],
    };
  }

  // 1) Transcribe + observe, chunked by size.
  const chunks: AudioClip[][] = [];
  let cur: AudioClip[] = [];
  let size = 0;
  for (const c of answered) {
    if (cur.length && size + c.base64.length > MAX_B64_PER_CALL) {
      chunks.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(c);
    size += c.base64.length;
  }
  if (cur.length) chunks.push(cur);

  const transcripts = new Map<string, string>();
  const clipMetrics = new Map<string, SpeechMetrics>();
  const observations: string[] = [];
  const keyOf = (c: AudioClip) => `${c.rec.part}-${c.rec.index}`;

  // 1a) Whisper (Groq or local) gives a verbatim transcript plus word timestamps -> objective fluency metrics.
  // Answers are normally transcribed in the background right after each one is recorded; only do the rest here.
  let engine: "groq" | "whisper" | "gemini" = "gemini";
  const engines = new Set<"groq" | "whisper">();
  try {
    for (const c of answered) {
      if (c.rec.transcript !== undefined && c.rec.metrics) {
        transcripts.set(keyOf(c), c.rec.transcript);
        clipMetrics.set(keyOf(c), c.rec.metrics);
        engines.add(c.rec.sttEngine ?? "whisper");
      }
    }
    for (const c of answered) {
      if (clipMetrics.has(keyOf(c))) continue;
      const r = await transcribe(Buffer.from(c.base64, "base64"));
      transcripts.set(keyOf(c), r.text);
      clipMetrics.set(keyOf(c), speechMetrics(r.words, r.duration || c.rec.durationSec, r.confidence));
      engines.add(r.engine);
    }
    engine = engines.has("whisper") ? "whisper" : "groq";
  } catch (e) {
    console.error("[stt] falling back to Gemini transcription:", (e as Error).message);
    transcripts.clear();
    clipMetrics.clear();
  }

  // 1b) Gemini listens to the audio for pronunciation/fluency observations (and transcribes only if Whisper was unavailable).
  const useRef = engine !== "gemini";
  // With a reference transcript and audio that fits in one request, the audio is attached to the final grading call instead
  // (one round trip fewer).
  const single = useRef && chunks.length === 1;
  for (const chunk of single ? [] : chunks) {
    const parts: { text?: string; inlineData?: { mimeType: string; data: string } }[] = [
      {
        text: useRef
          ? `You are an IELTS speaking examiner's assistant. Below are a candidate's recorded answers, each with a reference transcript from a speech recogniser (it may have dropped some fillers or hesitations — the AUDIO is the ground truth). For EACH answer write brief "observations" on fluency (pace, pausing, hesitation, self-correction), pronunciation (individual sounds, word stress, sentence stress, intonation, chunking, intelligibility, effect of first-language accent) and anything notable. Then give overall "pronunciation" and "fluency" notes across all answers (specific: name the sounds/words mispronounced, quote words).
Set "transcript" to "" (not needed).
Return ONLY JSON: {"answers": [{"index": 0, "transcript": "", "observations": "..."}], "pronunciation": "...", "fluency": "..."}`
          : `You are an IELTS speaking examiner's assistant. Below are a candidate's recorded answers. For EACH answer:
1. "transcript": a verbatim transcript of exactly what the candidate said, INCLUDING hesitations (um, uh), repetitions, false starts and self-corrections, and "(pause)" for long silences. Do not correct grammar. If inaudible write "(inaudible)". If silent write "".
2. "observations": brief notes on fluency (pace, pausing, hesitation), pronunciation (individual sounds, word stress, intonation, chunking, intelligibility) and anything notable.
Then give overall "pronunciation" and "fluency" notes across all answers (specific: name the sounds/words mispronounced).
Return ONLY JSON: {"answers": [{"index": 0, "transcript": "...", "observations": "..."}], "pronunciation": "...", "fluency": "..."}`,
      },
    ];
    chunk.forEach((c, i) => {
      parts.push({
        text: `\nAnswer index ${i} — Part ${c.rec.part}. Examiner asked: "${c.rec.question}" (duration ${Math.round(c.rec.durationSec)}s)${useRef ? `\nReference transcript: "${transcripts.get(keyOf(c)) ?? ""}"` : ""}`,
      });
      parts.push({ inlineData: { mimeType: c.mime, data: c.base64 } });
    });
    try {
      const r = await generateJson(parts, SpeakingTranscribeS, { temperature: 0.1, purpose: "speaking-observe", timeoutMs: 300_000 });
      r.answers.forEach((a) => {
        const clip = chunk[a.index];
        if (clip && !useRef) transcripts.set(keyOf(clip), a.transcript);
        if (a.observations) observations.push(`[Part ${clip?.rec.part}] ${a.observations}`);
      });
      if (r.pronunciation) observations.push(`Pronunciation overall: ${r.pronunciation}`);
      if (r.fluency) observations.push(`Fluency overall: ${r.fluency}`);
    } catch (e) {
      if (!useRef) throw e; // Whisper already gave us the transcript; audio notes are a bonus
      console.error("[speaking] audio observations unavailable:", (e as Error).message);
    }
  }

  const transcript = clips.map((c) => ({
    part: c.rec.part,
    question: c.rec.question,
    answer: transcripts.get(keyOf(c)) ?? "",
    durationSec: Math.round(c.rec.durationSec),
    metrics: clipMetrics.get(keyOf(c)),
  }));
  const overall = clipMetrics.size ? mergeMetrics([...clipMetrics.values()]) : undefined;
  const metricsText = overall
    ? `\nMEASURED SPEECH METRICS (from word-level timestamps; objective evidence for Fluency & Pronunciation):
- Overall: ${overall.words} words in ${overall.durationSec}s of answers; speaking rate ${overall.wpm} words/min (natural conversational English is roughly 120-160; under ~100 is slow/hesitant).
- ${overall.pauses} pauses of 0.5s or more (${overall.longPauses} of 1.5s or more; longest ${overall.longestPauseSec}s); pauses take ${Math.round(overall.pauseRatio * 100)}% of speaking time.
- Fillers detected (um/uh/er): ${overall.fillers}; immediate word repetitions: ${overall.repeats}. (The recogniser may omit some fillers, so treat these as minimums.)
- Average recogniser confidence ${overall.avgConfidence} (lower suggests less clear articulation).${engine === "groq" ? " (Word-level confidence is not available from this recogniser; rely on the audio for individual sounds.)" : ` Words it was unsure about (possible pronunciation or intelligibility problems): ${overall.unclearWords.join(", ") || "none"}.`}
- Per answer: ${transcript.filter((t) => t.metrics).map((t) => `P${t.part} ${t.metrics!.wpm}wpm/${t.metrics!.pauses}pauses/${t.metrics!.durationSec}s`).join("; ")}
`
    : "";

  // 2) Holistic assessment from transcript + audio observations.
  const partsTaken = [...new Set(clips.map((c) => c.rec.part))].sort();
  const prompt = `Assess this IELTS Speaking ${partsTaken.length === 3 ? "test" : `practice (Part ${partsTaken.join(", ")})`}.

${content.part2 ? `Part 2 cue card: ${content.part2.topic} — You should say: ${content.part2.bullets.join("; ")}; ${content.part2.finalPrompt}\n` : ""}
TRANSCRIPT (verbatim, with timings):
${transcript.map((t) => `[Part ${t.part}] Examiner: ${t.question}\nCandidate (${t.durationSec}s): ${t.answer || "(no answer)"}`).join("\n\n")}

${
  single
    ? `The candidate's recorded answers are attached as audio after these instructions, in the same order as the transcript. The transcript comes from a speech recogniser and may omit hesitations — the AUDIO is the ground truth. Listen for fluency (pace, pausing, hesitation, self-correction) and pronunciation (individual sounds, word and sentence stress, intonation, chunking, intelligibility, effect of first-language accent).`
    : `EXAMINER'S ASSISTANT NOTES FROM THE AUDIO (fluency & pronunciation evidence):\n${observations.join("\n") || "(not available)"}`
}
${metricsText}
BAND DESCRIPTORS:
${SPEAKING}

Instructions:
- Give each criterion a whole band with a 2-4 sentence justification citing what the candidate said. Pronunciation must rely on the audio${single ? "" : " notes"}.
- Consider answer length: Part 1 answers should be extended (2-4 sentences); Part 2 should last close to 2 minutes; Part 3 answers should be developed with reasons and examples. Very short answers limit Fluency & Coherence.
- "errors": up to 10 important grammar/vocabulary errors (quote exactly, correct, explain, category).
- "pronunciationNotes": 3-6 specific notes (sounds, word stress, sentence stress, intonation, chunking).
- "modelAnswers": for 3 of the questions the candidate answered weakest, give a natural Band 8-9 spoken answer (conversational, not essay-like).
- "strengths"/"improvements": 3-5 concrete points each.

Return ONLY JSON:
{"criteria": {"fluencyCoherence": {"band": 6, "comment": "..."}, "lexicalResource": {...}, "grammaticalRange": {...}, "pronunciation": {...}},
 "examinerComment": "...", "strengths": [...], "improvements": [...],
 "errors": [{"original": "...", "correction": "...", "explanation": "...", "category": "grammar"}],
 "pronunciationNotes": [...], "modelAnswers": [{"question": "...", "answer": "..."}]}`;

  const withAudio: { text?: string; inlineData?: { mimeType: string; data: string } }[] = [{ text: prompt }];
  if (single) {
    for (const c of chunks[0]) {
      withAudio.push({ text: `\nAudio — Part ${c.rec.part}. Examiner asked: "${c.rec.question}" (${Math.round(c.rec.durationSec)}s)` });
      withAudio.push({ inlineData: { mimeType: c.mime, data: c.base64 } });
    }
  }
  const grade = { system: EXAMINER_SYSTEM, temperature: 0.2, purpose: "speaking-assess" } as const;
  let r;
  try {
    r = await generateJson(withAudio, SpeakingAssessS, grade);
  } catch (e) {
    if (!single) throw e;
    // Audio was the likely problem (size or format); grade from transcript and metrics alone.
    console.error("[speaking] grading with audio failed, retrying without it:", (e as Error).message);
    r = await generateJson(prompt.replace(/The candidate's recorded answers are attached as audio[^\n]*/, "(Audio is not available; judge pronunciation cautiously from the recogniser confidence and unclear words above.)"), SpeakingAssessS, grade);
  }
  const crit = {
    fluencyCoherence: { ...r.criteria.fluencyCoherence, band: Math.round(clampBand(r.criteria.fluencyCoherence.band)) },
    lexicalResource: { ...r.criteria.lexicalResource, band: Math.round(clampBand(r.criteria.lexicalResource.band)) },
    grammaticalRange: { ...r.criteria.grammaticalRange, band: Math.round(clampBand(r.criteria.grammaticalRange.band)) },
    pronunciation: { ...r.criteria.pronunciation, band: Math.round(clampBand(r.criteria.pronunciation.band)) },
  };
  const avg = (crit.fluencyCoherence.band + crit.lexicalResource.band + crit.grammaticalRange.band + crit.pronunciation.band) / 4;
  return {
    band: roundDownHalf(avg),
    engine,
    metrics: overall,
    criteria: crit,
    examinerComment: r.examinerComment,
    strengths: r.strengths,
    improvements: r.improvements,
    errors: r.errors,
    pronunciationNotes: r.pronunciationNotes,
    transcript,
    modelAnswers: r.modelAnswers,
  };
}
