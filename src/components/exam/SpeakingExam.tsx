"use client";
import clsx from "clsx";
import { Mic, Square, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtTime } from "@/lib/client";
import { getMic, speak, startRecording, type RecorderHandle } from "@/lib/audio";
import type { SpeakingContent, TestRecord } from "@/lib/types";
import { ErrorBox } from "../ui";
import { ExamButton, ExamShell, ExamStatus, IntroScreen, type SectionProps } from "./common";

type Beat =
  | { kind: "say"; text: string; label: string }
  | { kind: "ask"; part: 1 | 2 | 3; index: number; question: string; maxSec: number; silenceMs: number; label: string }
  | { kind: "prep"; seconds: number; label: string }
  | { kind: "cue"; part: 2; index: number; question: string; maxSec: number; label: string };

function buildBeats(c: SpeakingContent): Beat[] {
  const beats: Beat[] = [];
  if (c.part1) {
    beats.push({ kind: "say", label: "Part 1 · Introduction and interview", text: "Good morning. This is the Speaking test. In this first part, I'd like to ask you some questions about yourself." });
    let idx = 0;
    const total = c.part1.topics.reduce((a, t) => a + t.questions.length, 0);
    for (const t of c.part1.topics) {
      beats.push({ kind: "say", label: `Part 1 · ${t.topic}`, text: `Let's talk about ${t.topic.toLowerCase().replace(/^your /, "your ")}.` });
      for (const q of t.questions) {
        idx++;
        beats.push({ kind: "ask", part: 1, index: idx, question: q, maxSec: 45, silenceMs: 2400, label: `Part 1 · ${t.topic} (${idx}/${total})` });
      }
    }
  }
  if (c.part2) {
    beats.push({
      kind: "say",
      label: "Part 2 · Individual long turn",
      text: "Now, I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. Before you talk, you'll have one minute to think about what you're going to say. You can make some notes if you wish. Here is your topic.",
    });
    beats.push({ kind: "prep", seconds: 60, label: "Part 2 · Preparation" });
    beats.push({ kind: "say", label: "Part 2 · Long turn", text: "All right? Remember, you have one to two minutes for this, so don't worry if I stop you. Can you start speaking now, please?" });
    beats.push({ kind: "cue", part: 2, index: 1, question: c.part2.topic, maxSec: 120, label: "Part 2 · Your talk (up to 2 minutes)" });
    c.part2.roundingOff.forEach((q, i) => beats.push({ kind: "ask", part: 2, index: 2 + i, question: q, maxSec: 30, silenceMs: 2200, label: "Part 2 · Follow-up question" }));
  }
  if (c.part3) {
    beats.push({ kind: "say", label: "Part 3 · Two-way discussion", text: `We've been talking about ${c.part2 ? c.part2.topic.replace(/^Describe /, "").replace(/\.$/, "") : c.part3.theme.toLowerCase()}, and now I'd like to discuss with you one or two more general questions related to this.` });
    c.part3.questions.forEach((q, i) =>
      beats.push({ kind: "ask", part: 3, index: i + 1, question: q, maxSec: 80, silenceMs: 2800, label: `Part 3 · ${c.part3!.theme} (${i + 1}/${c.part3!.questions.length})` }),
    );
  }
  beats.push({ kind: "say", label: "End of test", text: "Thank you. That is the end of the Speaking test." });
  return beats;
}

export function SpeakingExam({ test, attemptId, sectionIndex, practice, onSubmit, onStart }: SectionProps & { test: TestRecord }) {
  const content = test.content as SpeakingContent;
  const beats = useMemo(() => buildBeats(content), [content]);
  const [phase, setPhase] = useState<"check" | "run" | "done">("check");
  const [mic, setMic] = useState<"idle" | "ok" | "error">("idle");
  const [micErr, setMicErr] = useState("");
  const [level, setLevel] = useState(0);
  const [beat, setBeat] = useState<Beat | null>(null);
  const [state, setState] = useState<"examiner" | "prep" | "recording" | "saving">("examiner");
  const [timer, setTimer] = useState(0);
  const [showText, setShowText] = useState(true);
  const [notes, setNotes] = useState("");
  const [uploadErr, setUploadErr] = useState("");
  const [busy, setBusy] = useState(false);

  const stream = useRef<MediaStream | null>(null);
  const cancelled = useRef(false);
  const finishAnswer = useRef<(() => void) | null>(null);
  const uploads = useRef<Promise<unknown>[]>([]);
  const meter = useRef<RecorderHandle | null>(null);
  const speaking = useRef<{ done: Promise<void>; cancel: () => void } | null>(null);
  const t0 = useRef(0);
  const ran = useRef(false);

  useEffect(() => {
    fetch("/api/whisper", { method: "POST" }).catch(() => {});
  }, []);

  useEffect(() => {
    cancelled.current = false; // (strict mode re-mounts effects in dev)
    return () => {
      cancelled.current = true;
      speaking.current?.cancel();
      meter.current?.cancel();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const checkMic = async () => {
    try {
      stream.current = await getMic();
      meter.current?.cancel();
      meter.current = await startRecording(stream.current, { onLevel: setLevel });
      setMic("ok");
    } catch (e) {
      setMic("error");
      setMicErr((e as Error).message || "Microphone permission was denied.");
    }
  };

  const upload = useCallback(
    (b: Extract<Beat, { kind: "ask" | "cue" }>, wav: Blob, duration: number) => {
      const fd = new FormData();
      fd.append("file", wav, "answer.wav");
      fd.append("section", String(sectionIndex));
      fd.append("part", String(b.kind === "cue" ? 2 : b.part));
      fd.append("index", String(b.index));
      fd.append("question", b.question);
      fd.append("durationSec", duration.toFixed(1));
      const p = fetch(`/api/attempts/${attemptId}/recordings`, { method: "POST", body: fd })
        .then((r) => !r.ok && setUploadErr("An answer could not be saved. Check that the app is still running."))
        .catch(() => setUploadErr("An answer could not be saved. Check that the app is still running."));
      uploads.current.push(p);
    },
    [attemptId, sectionIndex],
  );

  const record = useCallback(
    async (b: Extract<Beat, { kind: "ask" | "cue" }>) => {
      if (!stream.current) return;
      meter.current?.cancel();
      let resolveDone!: () => void;
      const done = new Promise<void>((r) => (resolveDone = r));
      finishAnswer.current = resolveDone;
      const rec = await startRecording(stream.current, {
        onLevel: setLevel,
        silenceMs: b.kind === "cue" ? 6000 : b.silenceMs,
        onSilence: resolveDone,
        noSpeechMs: b.kind === "cue" ? 20000 : 12000,
        onNoSpeech: resolveDone,
      });
      setState("recording");
      const started = Date.now();
      const tick = setInterval(() => setTimer(Math.round((Date.now() - started) / 1000)), 250);
      const limit = setTimeout(resolveDone, b.maxSec * 1000);
      await done;
      clearInterval(tick);
      clearTimeout(limit);
      setState("saving");
      const out = await rec.stop();
      setLevel(0);
      if (out && out.duration >= 0.8) upload(b, out.wav, out.duration);
      finishAnswer.current = null;
    },
    [upload],
  );

  const run = useCallback(async () => {
    for (const b of beats) {
      if (cancelled.current) return;
      setBeat(b);
      if (b.kind === "say") {
        setState("examiner");
        speaking.current = speak(b.text);
        await speaking.current.done;
        await new Promise((r) => setTimeout(r, 400));
      } else if (b.kind === "ask") {
        setState("examiner");
        speaking.current = speak(b.question);
        await speaking.current.done;
        if (cancelled.current) return;
        await record(b);
      } else if (b.kind === "prep") {
        setState("prep");
        await new Promise<void>((resolve) => {
          const end = Date.now() + b.seconds * 1000;
          finishAnswer.current = resolve;
          const t = setInterval(() => {
            const left = Math.max(0, Math.round((end - Date.now()) / 1000));
            setTimer(left);
            if (left <= 0) {
              clearInterval(t);
              resolve();
            }
          }, 250);
          finishAnswer.current = () => {
            clearInterval(t);
            resolve();
          };
        });
        finishAnswer.current = null;
      } else if (b.kind === "cue") {
        setState("examiner");
        await record(b);
      }
    }
    if (cancelled.current) return;
    setPhase("done");
    setBusy(true);
    await Promise.all(uploads.current);
    await onSubmit({ timeSpentSec: Math.round((Date.now() - t0.current) / 1000) });
  }, [beats, record, onSubmit]);

  useEffect(() => {
    if (phase === "run" && !ran.current) {
      ran.current = true;
      void run();
    }
  }, [phase, run]);

  const endEarly = async () => {
    cancelled.current = true;
    speaking.current?.cancel();
    finishAnswer.current?.();
    setPhase("done");
    setBusy(true);
    await new Promise((r) => setTimeout(r, 1500));
    await Promise.all(uploads.current);
    await onSubmit({ timeSpentSec: Math.round((Date.now() - t0.current) / 1000) });
  };

  if (phase === "check") {
    return (
      <IntroScreen
        heading={practice ? "Speaking practice" : "IELTS Speaking"}
        time={practice ? undefined : "11–14 minutes"}
        instructions={["Answer every question out loud, as you would to an examiner in the room.", "Give full answers: a few sentences, not one or two words."]}
        information={[
          ...(content.part1 ? ["Part 1 (4–5 minutes): questions about yourself and familiar topics."] : []),
          ...(content.part2 ? ["Part 2 (3–4 minutes): you get a task card and 1 minute to prepare, then speak for up to 2 minutes."] : []),
          ...(content.part3 ? ["Part 3 (4–5 minutes): a discussion of more general and abstract ideas linked to Part 2."] : []),
        ]}
        notes={[
          "The examiner's questions are read aloud. Recording starts by itself when the examiner stops speaking.",
          "Recording stops after a short silence, or press Finish answer.",
          "Use Chrome or Edge, a quiet room and a headset if you can.",
          "Your answers are marked by AI for fluency, vocabulary, grammar and pronunciation.",
        ]}
        onStart={async () => {
          if (mic !== "ok") return void (await checkMic());
          meter.current?.cancel();
          t0.current = new Date(await onStart()).getTime();
          setPhase("run");
        }}
        startLabel={mic === "ok" ? "Start test" : "Allow microphone"}
      >
        <div className="mt-6 border border-exam-line px-5 py-4">
          <div className="flex flex-wrap items-center gap-4">
            <Mic className="size-5" aria-hidden />
            <div className="min-w-48 flex-1">
              <p className="font-bold">Microphone check</p>
              {mic === "ok" ? (
                <>
                  <div className="mt-1.5 h-2 overflow-hidden border border-exam-line" aria-label="Microphone level">
                    <div className="h-full bg-good transition-[width] duration-100" style={{ width: `${Math.min(100, level * 600)}%` }} />
                  </div>
                  <p className="mt-1 text-[0.85em] text-exam-muted">Say something. The bar should move.</p>
                </>
              ) : (
                <p className="text-[0.85em] text-exam-muted">Click “Allow microphone” and accept the browser prompt.</p>
              )}
            </div>
            <ExamButton variant="outline" onClick={() => speak("Good morning. Can you tell me your full name, please?")}>
              <Volume2 className="size-4" aria-hidden /> Test examiner voice
            </ExamButton>
          </div>
          {mic === "error" && (
            <div className="mt-3">
              <ErrorBox error={micErr} />
            </div>
          )}
        </div>
      </IntroScreen>
    );
  }

  const isRec = state === "recording";
  const showCard = beat?.kind === "prep" || beat?.kind === "cue" || (beat?.kind === "say" && !!content.part2 && beat.label.startsWith("Part 2"));
  return (
    <ExamShell
      timer={<ExamStatus>{beat?.label}</ExamStatus>}
      footer={
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-exam-line px-4 py-2 text-[14px]">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} className="accent-[var(--x-fg)]" />
            Show the question text (switch off to practise listening only)
          </label>
          <ExamButton variant="outline" className="px-3 py-1.5" onClick={() => void endEarly()} disabled={busy}>
            End test
          </ExamButton>
        </footer>
      }
    >
      <div className="h-full overflow-y-auto">
        <div className="x-content mx-auto flex min-h-full max-w-2xl flex-col justify-center px-6 py-8 text-center">
          <p className="text-[0.8em] font-bold uppercase tracking-wider text-exam-muted">
            {state === "examiner" ? "Examiner" : state === "prep" ? "Preparation time" : isRec ? "Your turn" : "Saving…"}
          </p>

          {showCard ? (
            <div className="mx-auto mt-4 w-full max-w-lg border-2 border-exam-fg p-6 text-left">
              <p className="text-[1.15em] font-bold">{content.part2?.topic}</p>
              <p className="mt-3 font-bold">You should say:</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {content.part2?.bullets.map((b) => <li key={b}>{b}</li>)}
              </ul>
              <p className="mt-2">{content.part2?.finalPrompt}</p>
            </div>
          ) : (
            <p key={beat?.kind === "ask" ? beat.question : beat?.label} className={clsx("mt-5 min-h-16 text-[1.45em] leading-snug transition-[filter] duration-300", !showText && "select-none blur-md")}>
              {beat?.kind === "ask" ? beat.question : beat?.kind === "say" ? beat.text : ""}
            </p>
          )}

          {state === "prep" && (
            <div className="mt-6">
              <p className="text-[2em] font-bold tabular-nums">{fmtTime(timer)}</p>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Make notes here (not marked)…" aria-label="Notes" className="mx-auto mt-3 h-28 w-full max-w-lg resize-none border border-exam-fg bg-exam-input p-3 text-[0.9em] text-exam-fg outline-none focus:border-2 focus:border-exam-accent" />
              <div className="mt-3">
                <ExamButton onClick={() => finishAnswer.current?.()}>I&apos;m ready: start speaking</ExamButton>
              </div>
            </div>
          )}

          {isRec && (
            <div className="mt-7">
              <div className="rec-pulse mx-auto grid size-20 place-items-center rounded-full bg-bad text-white">
                <Mic className="size-8" aria-hidden />
              </div>
              <div className="mx-auto mt-4 flex h-8 max-w-xs items-end justify-center gap-1" aria-hidden>
                {Array.from({ length: 16 }).map((_, i) => (
                  <span key={i} className="w-1.5 bg-exam-fg/70 transition-[height] duration-100" style={{ height: `${Math.max(4, Math.min(32, level * 500 * (0.4 + ((i * 7) % 10) / 10)))}px` }} />
                ))}
              </div>
              <p className="mt-2 text-[0.9em] tabular-nums text-exam-muted">
                {fmtTime(timer)} {beat?.kind === "cue" && "/ 2:00"}
              </p>
              <div className="mt-4">
                <ExamButton variant="outline" onClick={() => finishAnswer.current?.()}>
                  <Square className="size-4" aria-hidden /> Finish answer
                </ExamButton>
              </div>
            </div>
          )}

          {state === "examiner" && beat?.kind !== "prep" && (
            <p className="mt-5 flex items-center justify-center gap-2 text-[0.9em] text-exam-muted">
              <Volume2 className="size-4 animate-pulse" aria-hidden /> The examiner is speaking…
            </p>
          )}
          {uploadErr && (
            <div className="mt-4 text-left">
              <ErrorBox error={uploadErr} />
            </div>
          )}
          {phase === "done" && <p className="mt-5 text-[0.9em] text-exam-muted">Saving your recordings…</p>}
        </div>
      </div>
    </ExamShell>
  );
}
