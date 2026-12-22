"use client";
import { Headphones, Pause, Play, RotateCcw, SkipForward, Volume1, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApi, useJob } from "@/lib/client";
import { playTestTone } from "@/lib/audio";
import type { ListeningContent, TestRecord } from "@/lib/types";
import { ErrorBox, ProgressBar, Spinner } from "../ui";
import { QuestionGroupView } from "../QuestionGroupView";
import { ExamButton, ExamNav, ExamShell, ExamStatus, IntroScreen, SubmitDialog, useAutosave, useQuestionNav, type SectionProps } from "./common";

interface AudioPlan {
  ready: boolean;
  done: number;
  total: number;
  parts: { part: number; context: string; segments: { from: number; to: number; hash: string; ready: boolean }[] }[];
}

type Step =
  | { kind: "read"; seconds: number; part: number; from: number; label: string }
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
        from: s.from,
        label: si === 0 ? `Part ${p.part}. You have ${READ_SECONDS} seconds to look at questions ${s.from}–${s.to}.` : `Now look at questions ${s.from}–${s.to}.`,
      });
      steps.push({ kind: "audio", hash: s.hash, part: p.part, from: s.from, to: s.to, label: `Listen and answer questions ${s.from}–${s.to}.` });
    });
    if (pi === plan.parts.length - 1) steps.push({ kind: "check", seconds: CHECK_SECONDS, part: p.part, label: "That is the end of the Listening test. You now have 2 minutes to check your answers." });
  });
  return steps;
}

function VolumeControl({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <label className="mr-1 flex items-center gap-1.5 px-1.5" title="Volume">
      {value < 0.5 ? <Volume1 className="size-[18px]" aria-hidden /> : <Volume2 className="size-[18px]" aria-hidden />}
      <input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label="Volume" className="w-24 accent-[var(--x-fg)]" />
    </label>
  );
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
  const nav = useQuestionNav(allQs, setPart);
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
    if (step.kind !== "check") nav.setCurrent(step.from);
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
  if (plan.loading)
    return (
      <ExamShell>
        <div className="grid h-full place-items-center">
          <Spinner label="Loading test…" />
        </div>
      </ExamShell>
    );
  if (plan.error)
    return (
      <ExamShell>
        <div className="mx-auto max-w-lg p-8">
          <ErrorBox error={plan.error.message} />
        </div>
      </ExamShell>
    );
  if (!plan.data?.ready) {
    const d = plan.data;
    return (
      <ExamShell>
        <div className="x-content mx-auto max-w-xl px-6 py-12">
          <Headphones className="size-8" aria-hidden />
          <h1 className="mt-3 text-[1.4em] font-bold">Preparing the recording</h1>
          <p className="mt-2">The recording for this test is being made, with different speakers and accents. This takes a few minutes the first time; after that it starts straight away.</p>
          <div className="mt-5">
            <ProgressBar value={d?.done ?? 0} max={d?.total ?? 1} color="var(--x-fg)" />
            <p className="mt-1 text-[0.85em] text-exam-muted">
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
          <div className="mt-6">
            <ExamButton onClick={() => void gen.start(`/api/tests/${test.id}/audio`, {})} busy={gen.running}>
              {gen.job?.status === "error" ? "Try again" : "Prepare the recording"}
            </ExamButton>
          </div>
        </div>
      </ExamShell>
    );
  }

  if (phase === "intro") {
    const n = allQs.length;
    return (
      <IntroScreen
        heading={practice ? "Listening practice" : "IELTS Listening"}
        time={practice ? "about 10 minutes (practice)" : "approximately 30 minutes"}
        instructions={["Answer all the questions.", "You can change your answers at any time during the test."]}
        information={[
          `There are ${n} questions in this test.`,
          "Each question carries one mark.",
          ...(parts.length > 1 ? [`There are ${parts.length === 4 ? "four" : parts.length} parts to the test.`] : []),
          practice ? "In practice mode you can pause, replay and skip." : "You will hear each part once only.",
          "For each part of the test there will be time for you to look through the questions and time for you to check your answers.",
        ]}
        notes={[
          `Before each part you have ${READ_SECONDS} seconds to read the questions. The test moves to the next part by itself.`,
          "Type your answers as you listen. At the end you have 2 minutes to check them.",
          "You can highlight question text: select it, right-click and choose Highlight.",
          "Use headphones in a quiet room. Check the sound below before you start.",
        ]}
        onStart={async () => {
          const at = new Date(await onStart()).getTime();
          setT0(at);
          setPhase("playing");
        }}
      >
        <div className="mt-6 border border-exam-line px-5 py-4">
          <p className="font-bold">Sound check</p>
          <p className="mt-1 text-[0.92em]">Put on your headphones and play the sound. Change the volume until you can hear it clearly.</p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <ExamButton variant="outline" onClick={playTestTone}>
              <Play className="size-4" aria-hidden /> Play sound
            </ExamButton>
            <VolumeControl value={volume} onChange={setVolume} />
          </div>
        </div>
      </IntroScreen>
    );
  }

  const partData = parts.find((p) => p.number === part) ?? parts[0];
  const first = partData.groups[0].questions[0].number;
  const last = partData.groups[partData.groups.length - 1].questions.at(-1)!.number;
  const unanswered = allQs.filter((q) => !answers[q.n]?.trim()).length;
  const isAudio = step?.kind === "audio";
  const answered = (n: number) => !!answers[n]?.trim();
  const mmss = `${Math.floor(stepLeft / 60)}:${String(stepLeft % 60).padStart(2, "0")}`;

  const status = !step ? null : step.kind === "audio" ? (
    <ExamStatus>
      <Volume2 className={paused ? "size-4" : "size-4 animate-pulse"} aria-hidden /> {paused ? "Recording paused" : `Recording playing · Part ${step.part}`}
    </ExamStatus>
  ) : step.kind === "read" ? (
    <ExamStatus>
      <Headphones className="size-4" aria-hidden /> Reading time · {mmss}
    </ExamStatus>
  ) : (
    <ExamStatus>
      <b className={stepLeft <= 60 ? "text-bad" : ""}>Checking time · {mmss} left</b>
    </ExamStatus>
  );

  const practiceControls = practice && (
    <div className="flex items-center gap-1.5">
      {isAudio && (
        <>
          <ExamButton variant="outline" className="px-3 py-1.5" onClick={() => (audioRef.current?.paused ? void audioRef.current.play() : audioRef.current?.pause())}>
            {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
            {paused ? "Play" : "Pause"}
          </ExamButton>
          <ExamButton variant="outline" className="px-3 py-1.5" onClick={() => audioRef.current && (audioRef.current.currentTime = 0)}>
            <RotateCcw className="size-4" aria-hidden /> Replay
          </ExamButton>
        </>
      )}
      <ExamButton variant="outline" className="px-3 py-1.5" onClick={next}>
        <SkipForward className="size-4" aria-hidden /> Skip
      </ExamButton>
    </div>
  );

  return (
    <ExamShell
      timer={status}
      tools={<VolumeControl value={volume} onChange={setVolume} />}
      instructions={{ heading: `Part ${partData.number}`, text: step?.part === partData.number ? step.label : `Listen and answer questions ${first}–${last}.`, aside: practiceControls }}
      footer={
        <ExamNav
          parts={parts.map((p) => ({ number: p.number, label: `Part ${p.number}`, questions: allQs.filter((q) => q.group === p.number).map((q) => q.n) }))}
          part={part}
          current={nav.current}
          answered={answered}
          review={flags}
          onPart={nav.goPart}
          onQuestion={nav.go}
          onToggleReview={() =>
            setFlags((f) => {
              const x = new Set(f);
              if (x.has(nav.current)) x.delete(nav.current);
              else x.add(nav.current);
              return x;
            })
          }
          onPrev={() => nav.step(-1)}
          onNext={() => nav.step(1)}
          onSubmit={() => setConfirm(true)}
          submitLabel={practice ? "Finish" : "Submit"}
        />
      }
    >
      <audio ref={audioRef} onEnded={next} onPause={() => isAudio && audioRef.current && !audioRef.current.ended && setPaused(true)} onPlay={() => setPaused(false)} />
      <div className="h-full overflow-y-auto" {...nav.zone}>
        <div data-hl-zone className="x-content mx-auto max-w-4xl px-7 py-6">
          {playErr && (
            <div className="mb-4">
              <ErrorBox error={playErr} />
            </div>
          )}
          {parts.map((p) => (
            <div key={p.number} className={p.number === part ? "space-y-9" : "hidden"}>
              {p.groups.map((g) => (
                <QuestionGroupView key={g.id} group={g} answers={answers} current={nav.current} onChange={(q, v) => setAnswers((a) => ({ ...a, [q]: v }))} />
              ))}
            </div>
          ))}
        </div>
      </div>
      {confirm && <SubmitDialog unanswered={unanswered} flagged={flags.size} busy={busy} practice={practice} onCancel={() => setConfirm(false)} onConfirm={submit} />}
    </ExamShell>
  );
}
