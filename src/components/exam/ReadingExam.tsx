"use client";
import { memo, useCallback, useMemo, useState } from "react";
import type { ReadingContent, TestRecord } from "@/lib/types";
import { QuestionGroupView } from "../QuestionGroupView";
import { ElapsedClock, ExamNav, ExamShell, ExamTimer, IntroScreen, SplitPane, SubmitDialog, useAutosave, useCountdown, useQuestionNav, type SectionProps } from "./common";

const Passage = memo(function Passage({ passage }: { passage: ReadingContent["sections"][number]["passage"] }) {
  return (
    <article className="x-passage">
      <h2 className="mb-1 text-[1.35em] font-bold leading-snug">{passage.title}</h2>
      {passage.subtitle && <p className="mb-4 italic">{passage.subtitle}</p>}
      {passage.paragraphs.map((p, i) => (
        <p key={i}>
          {p.label && <b className="mr-2">{p.label}</b>}
          {p.text}
        </p>
      ))}
    </article>
  );
});

export function ReadingExam({ test, practice, initial, onSubmit, onSave, onStart }: SectionProps & { test: TestRecord }) {
  const content = test.content as ReadingContent;
  const sections = content.sections;
  const totalSec = practice ? sections.length * 20 * 60 : 60 * 60;
  const [started, setStarted] = useState(!!initial.startedAt || Object.keys(initial.answers ?? {}).length > 0);
  const [deadline, setDeadline] = useState<number | null>(initial.startedAt ? new Date(initial.startedAt).getTime() + totalSec * 1000 : null);
  const [answers, setAnswers] = useState<Record<string, string>>(initial.answers ?? {});
  const [flags, setFlags] = useState<Set<number>>(new Set(initial.flags ?? []));
  const [cur, setCur] = useState(sections[0].number);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [t0, setT0] = useState(() => Date.now() - (initial.timeSpentSec ?? 0) * 1000);

  const allQs = useMemo(() => sections.flatMap((s) => s.groups.flatMap((g) => g.questions.map((q) => ({ n: q.number, group: s.number })))), [sections]);
  const nav = useQuestionNav(allQs, setCur);
  const payload = useCallback(() => ({ answers, flags: [...flags], timeSpentSec: Math.round((Date.now() - t0) / 1000) }), [answers, flags, t0]);
  useAutosave(payload, onSave, 8000, started);

  const submit = useCallback(async () => {
    setBusy(true);
    await onSubmit(payload());
  }, [onSubmit, payload]);

  const left = useCountdown(deadline, () => !practice && void submit());

  if (!started) {
    const n = allQs.length;
    return (
      <IntroScreen
        heading={practice ? "Reading practice" : "IELTS Reading"}
        time={practice ? "untimed (practice)" : "1 hour"}
        instructions={["Answer all the questions.", "You can change your answers at any time during the test."]}
        information={[
          `There are ${n} questions in this test.`,
          "Each question carries one mark.",
          `There ${sections.length === 1 ? "is one part" : `are ${sections.length === 3 ? "three" : sections.length} parts`} to the test.`,
          ...(practice ? [] : ["The clock at the top of the screen shows how much time is left. It turns red when 10 minutes are left."]),
        ]}
        notes={[
          "Type your answers straight into the boxes. There is no extra time to transfer answers.",
          "To highlight, select text, right-click and choose Highlight. Choose Notes to add a note.",
          "Tick Review at the bottom left to mark a question you want to come back to.",
          "Spelling counts, and you must keep to the word limit in the instructions.",
          "Use the menu at the top right to change the colours or text size.",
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

  const section = sections.find((s) => s.number === cur) ?? sections[0];
  const first = section.groups[0].questions[0].number;
  const last = section.groups[section.groups.length - 1].questions.at(-1)!.number;
  const unanswered = allQs.filter((q) => !answers[q.n]?.trim()).length;
  const answered = (n: number) => !!answers[n]?.trim();

  return (
    <ExamShell
      timer={practice ? <ElapsedClock start={t0} /> : <ExamTimer left={left} />}
      instructions={{ heading: `Part ${section.number}`, text: `Read the text and answer questions ${first}–${last}.` }}
      footer={
        <ExamNav
          parts={sections.map((s) => ({ number: s.number, label: `Part ${s.number}`, questions: allQs.filter((q) => q.group === s.number).map((q) => q.n) }))}
          part={cur}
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
      <div className="h-full px-4 pb-3 pt-3">
        <div className="h-full border border-exam-line">
          <SplitPane
            leftLabel="Reading passage"
            rightLabel="Questions"
            left={
              <div data-hl-zone className="x-content px-7 py-6">
                {sections.map((s) => (
                  <div key={s.number} className={s.number === cur ? "" : "hidden"}>
                    <Passage passage={s.passage} />
                  </div>
                ))}
              </div>
            }
            right={
              <div data-hl-zone className="x-content px-7 py-6" {...nav.zone}>
                {sections.map((s) => {
                  const labels = s.passage.paragraphs.map((p) => p.label).filter(Boolean) as string[];
                  return (
                    <div key={s.number} className={s.number === cur ? "space-y-9" : "hidden"}>
                      {s.groups.map((g) => (
                        <QuestionGroupView key={g.id} group={g} answers={answers} current={nav.current} onChange={(q, v) => setAnswers((a) => ({ ...a, [q]: v }))} paragraphLabels={labels} />
                      ))}
                    </div>
                  );
                })}
              </div>
            }
          />
        </div>
      </div>
      {confirm && <SubmitDialog unanswered={unanswered} flagged={flags.size} busy={busy} practice={practice} onCancel={() => setConfirm(false)} onConfirm={submit} />}
    </ExamShell>
  );
}
