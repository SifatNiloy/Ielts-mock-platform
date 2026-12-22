"use client";
import { useCallback, useState } from "react";
import { countWords } from "@/lib/scoring";
import type { TestRecord, WritingContent } from "@/lib/types";
import { VisualView } from "../VisualView";
import { ElapsedClock, ExamNav, ExamShell, ExamTimer, IntroScreen, SplitPane, SubmitDialog, useAutosave, useCountdown, type SectionProps } from "./common";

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
    const both = tasks.length > 1;
    return (
      <IntroScreen
        heading={practice ? `Writing practice · Task ${tasks[0].number}` : "IELTS Writing"}
        time={both ? "1 hour" : `${tasks[0].minutes} minutes`}
        instructions={both ? ["Answer both parts.", "You can change your answers at any time during the test."] : ["Answer the task.", "You can change your answer at any time."]}
        information={
          both
            ? ["There are two parts in this test.", "Part 2 contributes twice as much as Part 1 to the writing score.", "The clock at the top of the screen shows how much time is left."]
            : [`You should spend about ${tasks[0].minutes} minutes on this task and write at least ${tasks[0].minWords} words.`]
        }
        notes={[
          both ? "Spend about 20 minutes on Part 1 (at least 150 words) and 40 minutes on Part 2 (at least 250 words)." : "Answers shorter than the minimum are penalised.",
          "Write in full sentences. Notes and bullet points lose marks.",
          "There is no spell-check, as in the real test. The word count is shown under the answer box.",
          "Click Part 1 or Part 2 at the bottom of the screen to move between the tasks.",
          "The AI examiner marks task achievement / response, coherence and cohesion, vocabulary, and grammar.",
        ]}
        onStart={async () => {
          const at = new Date(await onStart()).getTime();
          setT0(at);
          setDeadline(at + totalSec * 1000);
          setStarted(true);
        }}
      />
    );
  }

  const task = tasks.find((t) => t.number === cur) ?? tasks[0];
  const text = texts[task.number] ?? "";
  const wc = countWords(text);
  const partNo = (n: number) => (tasks.length > 1 ? tasks.findIndex((t) => t.number === n) + 1 : n);

  return (
    <ExamShell
      timer={practice ? <ElapsedClock start={t0} /> : <ExamTimer left={left} />}
      instructions={{ heading: `Part ${partNo(task.number)}`, text: `You should spend about ${task.minutes} minutes on this task. Write at least ${task.minWords} words.` }}
      footer={
        <ExamNav
          parts={tasks.map((t) => ({ number: t.number, label: `Part ${partNo(t.number)}`, questions: [], extra: `${countWords(texts[t.number] ?? "")} words` }))}
          part={cur}
          onPart={(p) => setCur(p as typeof cur)}
          onSubmit={() => setConfirm(true)}
          submitLabel={practice ? "Finish" : "Submit"}
        />
      }
    >
      <div className="h-full px-4 pb-3 pt-3">
        <div className="h-full border border-exam-line">
          <SplitPane
            leftLabel="Writing task"
            rightLabel="Your answer"
            left={
              <div data-hl-zone className="x-content px-7 py-6">
                <div className="whitespace-pre-line">{task.prompt}</div>
                {task.visuals?.map((v, i) => <VisualView key={i} spec={v} />)}
              </div>
            }
            right={
              <div className="flex h-full min-h-80 flex-col px-5 py-5">
                <textarea
                  key={task.number}
                  value={text}
                  onChange={(e) => setTexts((t) => ({ ...t, [task.number]: e.target.value }))}
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                  aria-label={`Your answer for part ${partNo(task.number)}`}
                  className="x-content min-h-0 flex-1 resize-none border border-exam-fg bg-exam-input p-4 text-exam-fg outline-none focus:border-2 focus:border-exam-accent"
                />
                <p className="mt-2 text-right text-[15px] tabular-nums" aria-live="polite">
                  Words: <b>{wc}</b>
                  {practice && wc < task.minWords && <span className="text-exam-muted"> (minimum {task.minWords})</span>}
                </p>
              </div>
            }
          />
        </div>
      </div>
      {confirm && (
        <SubmitDialog
          unanswered={tasks.filter((t) => countWords(texts[t.number] ?? "") < 20).length}
          flagged={0}
          busy={busy}
          practice={practice}
          unit="part"
          onCancel={() => setConfirm(false)}
          onConfirm={submit}
        />
      )}
    </ExamShell>
  );
}
