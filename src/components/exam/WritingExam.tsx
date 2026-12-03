"use client";
import clsx from "clsx";
import { useCallback, useState } from "react";
import { countWords } from "@/lib/scoring";
import type { TestRecord, WritingContent } from "@/lib/types";
import { Button } from "../ui";
import { VisualView } from "../VisualView";
import { ElapsedClock, ExamHeader, IntroScreen, SubmitDialog, useAutosave, useCountdown, type SectionProps } from "./common";

export function WritingExam({ test, practice, initial, onSubmit, onSave, onStart }: SectionProps & { test: TestRecord }) {
  const content = test.content as WritingContent;
  const tasks = content.tasks;
  const totalSec = tasks.reduce((a, t) => a + t.minutes, 0) * 60;
  const [started, setStarted] = useState(!!initial.startedAt);
  const [deadline, setDeadline] = useState<number | null>(initial.startedAt ? new Date(initial.startedAt).getTime() + totalSec * 1000 : null);
  const [texts, setTexts] = useState<Record<string, string>>(initial.writing ?? {});
  const [cur, setCur] = useState(tasks[0].number);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [t0, setT0] = useState(() => Date.now() - (initial.timeSpentSec ?? 0) * 1000);

  const payload = useCallback(() => ({ writing: texts, timeSpentSec: Math.round((Date.now() - t0) / 1000) }), [texts, t0]);
  useAutosave(payload, onSave, 6000, started);
  const submit = useCallback(async () => {
    setBusy(true);
    await onSubmit(payload());
  }, [onSubmit, payload]);
  const left = useCountdown(deadline, () => !practice && void submit());

  if (!started) {
    return (
      <IntroScreen
        skill="writing"
        heading={practice ? `Writing practice · Task ${tasks[0].number}` : "Academic Writing"}
        minutes={Math.round(totalSec / 60)}
        rules={[
          tasks.length > 1 ? "There are 2 tasks. Task 2 contributes twice as much as Task 1 to your Writing score." : `Task ${tasks[0].number}: aim for at least ${tasks[0].minWords} words.`,
          tasks.length > 1 ? "You should spend about 20 minutes on Task 1 (at least 150 words) and 40 minutes on Task 2 (at least 250 words)." : `You should spend about ${tasks[0].minutes} minutes on this task.`,
          "Answers shorter than the minimum word count are penalised. Write in full sentences — notes or bullet points are not acceptable.",
          "There is no spell-check, exactly like the real exam. The word count is displayed as you type.",
          "Your response is assessed on Task Achievement/Response, Coherence & Cohesion, Lexical Resource and Grammatical Range & Accuracy.",
        ]}
        onStart={async () => {
          const at = new Date(await onStart()).getTime();
          setT0(at);
          setDeadline(at + totalSec * 1000);
          setStarted(true);
        }}
        startLabel="Start Writing"
      />
    );
  }

  const task = tasks.find((t) => t.number === cur) ?? tasks[0];
  const text = texts[task.number] ?? "";
  const wc = countWords(text);
  const under = wc < task.minWords;

  return (
    <div className="flex h-screen flex-col bg-bg">
      <ExamHeader skill="writing" title={practice ? "Writing practice" : "Academic Writing"} left={left} total={totalSec} practice={practice} right={practice ? <ElapsedClock start={t0} /> : null} warnAt={600} />
      <div className="flex gap-1 border-b border-line bg-surface px-4 py-2">
        {tasks.map((t) => (
          <button key={t.number} type="button" onClick={() => setCur(t.number)} className={clsx("rounded-lg px-4 py-1.5 text-sm font-medium", t.number === cur ? "bg-ink text-white" : "text-muted hover:bg-bg")}>
            Task {t.number}
            <span className="ml-2 text-xs opacity-70">{countWords(texts[t.number] ?? "")} words</span>
          </button>
        ))}
        <div className="ml-auto">
          <Button onClick={() => setConfirm(true)}>{practice ? "Finish" : "Submit"}</Button>
        </div>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        <div className="min-h-0 overflow-y-auto border-r border-line bg-surface px-8 py-6">
          <p className="mb-3 font-sans text-sm font-semibold text-muted">
            WRITING TASK {task.number} — You should spend about {task.minutes} minutes on this task.
          </p>
          <div className="exam-text whitespace-pre-line">{task.prompt}</div>
          {task.visuals?.map((v, i) => <VisualView key={i} spec={v} />)}
        </div>
        <div className="flex min-h-0 flex-col px-6 py-5">
          <textarea
            key={task.number}
            value={text}
            onChange={(e) => setTexts((t) => ({ ...t, [task.number]: e.target.value }))}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            aria-label={`Your answer for Task ${task.number}`}
            placeholder="Type your answer here…"
            className="exam-text min-h-0 flex-1 resize-none rounded-xl border border-line-strong bg-white p-5 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className={clsx("font-medium tabular-nums", under ? "text-warn" : "text-good")}>
              Word count: {wc} {under ? `(minimum ${task.minWords})` : "✓"}
            </span>
            <span className="text-xs text-muted">Autosaved</span>
          </div>
        </div>
      </div>
      {confirm && (
        <SubmitDialog
          unanswered={tasks.filter((t) => countWords(texts[t.number] ?? "") < 20).length}
          flagged={0}
          busy={busy}
          practice={practice}
          onCancel={() => setConfirm(false)}
          onConfirm={submit}
        />
      )}
    </div>
  );
}
