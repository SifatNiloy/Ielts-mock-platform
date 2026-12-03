"use client";
import clsx from "clsx";
import { Headphones, Pause, Play, SkipForward, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApi, useJob } from "@/lib/client";
import { playTestTone } from "@/lib/audio";
import type { ListeningContent, TestRecord } from "@/lib/types";
import { Button, ErrorBox, ProgressBar, Spinner } from "../ui";
import { QuestionGroupView } from "../QuestionGroupView";
import { ElapsedClock, ExamHeader, IntroScreen, QuestionPalette, SubmitDialog, useAutosave, type SectionProps } from "./common";

interface AudioPlan {
  ready: boolean;
  done: number;
  total: number;
  parts: { part: number; context: string; segments: { from: number; to: number; hash: string; ready: boolean }[] }[];
}

type Step =
  | { kind: "read"; seconds: number; part: number; label: string }
  | { kind: "audio"; hash: string; part: number; label: string; from: number; to: number }
  | { kind: "check"; seconds: number; part: number; label: string };

const READ_SECONDS = 30;
const CHECK_SECONDS = 120;

function buildSteps(plan: AudioPlan): Step[] {
  const steps: Step[] = [];
  plan.parts.forEach((p, pi) => {
    p.segments.forEach((s, si) => {
      steps.push({
        kind: "read",
        seconds: READ_SECONDS,
        part: p.part,
        label: si === 0 ? `Part ${p.part}: you have ${READ_SECONDS} seconds to look at Questions ${s.from}–${s.to}.` : `Now look at Questions ${s.from}–${s.to}.`,
      });
      steps.push({ kind: "audio", hash: s.hash, part: p.part, from: s.from, to: s.to, label: `Part ${p.part} — listen carefully (Questions ${s.from}–${s.to})` });
    });
    if (pi === plan.parts.length - 1) steps.push({ kind: "check", seconds: CHECK_SECONDS, part: p.part, label: "You now have 2 minutes to check your answers." });
  });
  return steps;
}

export function ListeningExam({ test, practice, initial, onSubmit, onSave, onStart }: SectionProps & { test: TestRecord }) {
  const content = test.content as ListeningContent;
  const parts = content.parts;
  const plan = useApi<AudioPlan>(`/api/tests/${test.id}/audio`);
  const gen = useJob(() => void plan.reload());
  const [phase, setPhase] = useState<"intro" | "playing">("intro");
  const [answers, setAnswers] = useState<Record<string, string>>(initial.answers ?? {});
  const [flags, setFlags] = useState<Set<number>>(new Set(initial.flags ?? []));
  const [part, setPart] = useState(parts[0].number);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [stepLeft, setStepLeft] = useState(0);
  const [paused, setPaused] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [playErr, setPlayErr] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);
  const [t0, setT0] = useState(() => Date.now() - (initial.timeSpentSec ?? 0) * 1000);

  const steps = useMemo(() => (plan.data ? buildSteps(plan.data) : []), [plan.data]);
  const step = steps[stepIdx];

  const allQs = useMemo(() => parts.flatMap((p) => p.groups.flatMap((g) => g.questions.map((q) => ({ n: q.number, group: p.number })))), [parts]);
  const payload = useCallback(() => ({ answers, flags: [...flags], timeSpentSec: Math.round((Date.now() - t0) / 1000) }), [answers, flags, t0]);
  useAutosave(payload, onSave, 8000, phase === "playing");

  const submit = useCallback(async () => {
    setBusy(true);
    audioRef.current?.pause();
    await onSubmit(payload());
  }, [onSubmit, payload]);

  const next = useCallback(() => setStepIdx((i) => Math.min(i + 1, steps.length - 1)), [steps.length]);

  // Drive the current step.
  useEffect(() => {
    if (phase !== "playing" || !step) return;
    setPart(step.part);
    if (step.kind === "audio") {
      const a = audioRef.current;
      if (!a) return;
      a.src = `/api/audio/${step.hash}`;
      a.volume = volume;
      setPlayErr("");
      a.play().catch((e) => setPlayErr(`Could not play audio: ${e.message}`));
      return;
    }
    audioRef.current?.pause();
    const end = Date.now() + step.seconds * 1000;
    setStepLeft(step.seconds);
    const t = setInterval(() => {
      if (paused) return;
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setStepLeft(s);
      if (s <= 0) {
        clearInterval(t);
        if (step.kind === "check") {
          if (!practice) void submit();
        } else next();
      }
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, stepIdx, steps.length]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // ───────── Preparing audio ─────────
  if (plan.loading) return <div className="grid min-h-screen place-items-center"><Spinner label="Loading test…" /></div>;
  if (plan.error) return <div className="mx-auto max-w-lg p-8"><ErrorBox error={plan.error.message} /></div>;
  if (!plan.data?.ready) {
    const d = plan.data;
    return (
      <div className="grid min-h-screen place-items-center bg-bg p-6">
        <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-8">
          <Headphones className="size-8 text-listening" aria-hidden />
          <h1 className="mt-3 text-xl font-semibold">Preparing the recording</h1>
          <p className="mt-1 text-sm text-muted">
            The recording for this test is being prepared, with different speakers and accents. This takes a few minutes the first time; after that it starts instantly.
          </p>
          <div className="mt-4">
            <ProgressBar value={d?.done ?? 0} max={d?.total ?? 1} color="var(--color-listening)" />
            <p className="mt-1 text-xs text-muted">
              {d?.done ?? 0} of {d?.total ?? "?"} parts ready
            </p>
          </div>
          {gen.job?.status === "running" && (
            <div className="mt-4">
              <Spinner label={gen.job.progress} />
            </div>
          )}
          {gen.job?.status === "error" && (
            <div className="mt-4">
              <ErrorBox error={gen.job.error ?? "Failed to create audio"} details={gen.job.details} />
            </div>
          )}
          <div className="mt-5">
            <Button onClick={() => void gen.start(`/api/tests/${test.id}/audio`, {})} loading={gen.running}>
              {gen.job?.status === "error" ? "Try again" : "Prepare the recording"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <IntroScreen
        skill="listening"
        heading={practice ? "Listening practice" : "Listening"}
        minutes={practice ? undefined : 30}
        rules={[
          `You will hear ${parts.length > 1 ? "four recordings" : "a recording"}. ${practice ? "You can pause, replay and skip in practice mode." : "Each recording is played ONCE only — you cannot pause or replay it."}`,
          `${allQs.length} questions. Answer as you listen; the questions follow the order of the recording.`,
          `Before each part you will have ${READ_SECONDS} seconds to read the questions.`,
          "Spelling matters. Follow the word limit in the instructions.",
          "At the end you have 2 minutes to check your answers.",
          "Use headphones in a quiet room. Check the volume below before you start.",
        ]}
        onStart={async () => {
          const at = new Date(await onStart()).getTime();
          setT0(at);
          setPhase("playing");
        }}
        startLabel="Start Listening"
      >
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-bg px-4 py-3">
          <Volume2 className="size-5 text-muted" aria-hidden />
          <Button variant="secondary" size="sm" onClick={playTestTone}>
            Play test sound
          </Button>
          <input type="range" min={0.2} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" className="w-40 accent-brand" />
        </div>
      </IntroScreen>
    );
  }

  const partData = parts.find((p) => p.number === part) ?? parts[0];
  const unanswered = allQs.filter((q) => !answers[q.n]?.trim()).length;
  const isAudio = step?.kind === "audio";

  return (
    <div className="flex h-screen flex-col bg-bg">
      <ExamHeader skill="listening" title={practice ? "Listening practice" : "Listening"} left={null} practice={practice} right={practice ? <ElapsedClock start={t0} /> : null} />
      <audio ref={audioRef} onEnded={next} onPause={() => isAudio && audioRef.current && !audioRef.current.ended && setPaused(true)} onPlay={() => setPaused(false)} />

      <div className="flex flex-wrap items-center gap-4 border-b border-line bg-listening/5 px-5 py-2.5 text-sm" style={{ background: "color-mix(in srgb, var(--color-listening) 8%, white)" }}>
        <span key={stepIdx} className="fade-in flex items-center gap-2 font-medium" style={{ color: "var(--color-listening)" }}>
          {isAudio ? <Volume2 className="size-4 animate-pulse" aria-hidden /> : <Headphones className="size-4" aria-hidden />}
          {step?.label}
        </span>
        {step && step.kind !== "audio" && (
          <span className="rounded-md bg-white px-2 py-0.5 font-mono font-semibold tabular-nums" role="timer">
            {Math.floor(stepLeft / 60)}:{String(stepLeft % 60).padStart(2, "0")}
          </span>
        )}
        <div className="ml-auto flex items-center gap-3">
          {practice && isAudio && (
            <>
              <Button size="sm" variant="secondary" onClick={() => (audioRef.current?.paused ? void audioRef.current.play() : audioRef.current?.pause())}>
                {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
                {paused ? "Play" : "Pause"}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => audioRef.current && (audioRef.current.currentTime = 0)}>
                Replay
              </Button>
            </>
          )}
          {practice && (
            <Button size="sm" variant="secondary" onClick={next}>
              <SkipForward className="size-4" aria-hidden /> Skip
            </Button>
          )}
          <label className="flex items-center gap-2 text-xs text-muted">
            <Volume2 className="size-4" aria-hidden />
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" className="w-24 accent-brand" />
          </label>
        </div>
      </div>
      {playErr && <div className="px-5 pt-2"><ErrorBox error={playErr} /></div>}

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-3xl space-y-5">
          <div>
            <h2 className="text-xl font-semibold">Part {partData.number}</h2>
            <p className="text-sm text-muted">
              Questions {partData.groups[0].questions[0].number}–{partData.groups[partData.groups.length - 1].questions.at(-1)!.number} · You will hear {partData.context}.
            </p>
          </div>
          {partData.groups.map((g) => (
            <QuestionGroupView
              key={g.id}
              group={g}
              answers={answers}
              onChange={(n, v) => setAnswers((a) => ({ ...a, [n]: v }))}
              flagged={flags}
              onFlag={(n) =>
                setFlags((f) => {
                  const x = new Set(f);
                  if (x.has(n)) x.delete(n);
                  else x.add(n);
                  return x;
                })
              }
            />
          ))}
        </div>
      </div>

      <QuestionPalette
        items={allQs}
        answered={(n) => !!answers[n]?.trim()}
        flagged={flags}
        currentGroup={part}
        groupLabel="Part"
        onGroup={setPart}
        onJump={(n, g) => {
          setPart(g);
          setTimeout(() => document.getElementById(`q-${n}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 50);
        }}
      >
        <Button className={clsx(!practice && step?.kind !== "check" && "opacity-70")} onClick={() => setConfirm(true)}>
          {practice ? "Finish" : "Submit"}
        </Button>
      </QuestionPalette>
      {confirm && <SubmitDialog unanswered={unanswered} flagged={flags.size} busy={busy} practice={practice} onCancel={() => setConfirm(false)} onConfirm={submit} />}
    </div>
  );
}

