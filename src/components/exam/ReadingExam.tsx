"use client";
import clsx from "clsx";
import { Highlighter } from "lucide-react";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import type { ReadingContent } from "@/lib/types";
import { Button } from "../ui";
import { QuestionGroupView } from "../QuestionGroupView";
import { ElapsedClock, ExamHeader, IntroScreen, QuestionPalette, SubmitDialog, useAutosave, useCountdown, type SectionProps } from "./common";
import type { TestRecord } from "@/lib/types";

/** Memoised so highlights applied directly to the DOM are never wiped by React re-renders. */
const Passage = memo(function Passage({ passage }: { passage: ReadingContent["sections"][number]["passage"] }) {
  return (
    <article className="exam-text">
      <h2 className="mb-1 text-2xl font-bold">{passage.title}</h2>
      {passage.subtitle && <p className="mb-4 italic text-muted">{passage.subtitle}</p>}
      {passage.paragraphs.map((p, i) => (
        <p key={i} className="mb-4">
          {p.label && <b className="mr-2 inline-grid size-6 place-items-center rounded bg-ink font-sans text-sm text-white">{p.label}</b>}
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
  const [tool, setTool] = useState<{ x: number; y: number } | null>(null);
  const [t0, setT0] = useState(() => Date.now() - (initial.timeSpentSec ?? 0) * 1000);
  const passageRef = useRef<HTMLDivElement>(null);

  const allQs = useMemo(() => sections.flatMap((s) => s.groups.flatMap((g) => g.questions.map((q) => ({ n: q.number, group: s.number })))), [sections]);
  const payload = useCallback(() => ({ answers, flags: [...flags], timeSpentSec: Math.round((Date.now() - t0) / 1000) }), [answers, flags, t0]);
  useAutosave(payload, onSave, 8000, started);

  const submit = useCallback(async () => {
    setBusy(true);
    await onSubmit(payload());
  }, [onSubmit, payload]);

  const left = useCountdown(deadline, () => !practice && void submit());

  if (!started) {
    return (
      <IntroScreen
        skill="reading"
        heading={practice ? "Reading practice" : "Academic Reading"}
        minutes={practice ? undefined : 60}
        rules={[
          `${allQs.length} questions across ${sections.length} passage${sections.length > 1 ? "s" : ""}.`,
          "There is no extra time to transfer answers — type them directly as you go.",
          "Select text in the passage and click Highlight to mark it. Click a highlight to remove it.",
          "Use the flag next to a question number to mark it for review. All answered numbers turn dark in the bottom bar.",
          "Spelling counts. Do not write more than the word limit stated in the instructions.",
          "There is no negative marking — answer every question.",
        ]}
        onStart={async () => {
          const at = new Date(await onStart()).getTime();
          setT0(at);
          setDeadline(at + totalSec * 1000);
          setStarted(true);
        }}
        startLabel="Start Reading"
      />
    );
  }

  const section = sections.find((s) => s.number === cur) ?? sections[0];
  const labels = section.passage.paragraphs.map((p) => p.label).filter(Boolean) as string[];

  const onMouseUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !passageRef.current?.contains(sel.anchorNode) || !passageRef.current?.contains(sel.focusNode)) return setTool(null);
    const r = sel.getRangeAt(0).getBoundingClientRect();
    setTool({ x: r.left + r.width / 2, y: r.top - 8 });
  };
  const highlight = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const mark = document.createElement("mark");
    mark.className = "hl";
    try {
      range.surroundContents(mark);
    } catch {
      mark.appendChild(range.extractContents());
      range.insertNode(mark);
    }
    sel.removeAllRanges();
    setTool(null);
  };
  const onPassageClick = (e: React.MouseEvent) => {
    const el = e.target as HTMLElement;
    if (el.tagName === "MARK" && window.getSelection()?.isCollapsed) {
      const parent = el.parentNode!;
      while (el.firstChild) parent.insertBefore(el.firstChild, el);
      parent.removeChild(el);
      parent.normalize();
    }
  };

  const unanswered = allQs.filter((q) => !answers[q.n]?.trim()).length;

  return (
    <div className="flex h-screen flex-col bg-bg">
      <ExamHeader skill="reading" title={practice ? "Reading practice" : "Academic Reading"} left={practice ? null : left} total={totalSec} practice={practice} right={practice ? <ElapsedClock start={t0} /> : null} />
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        <div className="relative min-h-0 border-r border-line bg-surface">
          <div className="flex gap-1 border-b border-line px-4 py-2">
            {sections.map((s) => (
              <button key={s.number} type="button" onClick={() => setCur(s.number)} className={clsx("rounded-lg px-3 py-1 text-sm font-medium", s.number === cur ? "bg-ink text-white" : "text-muted hover:bg-bg")}>
                {sections.length > 1 ? `Passage ${s.number}` : "Passage"}
              </button>
            ))}
            <span className="ml-auto flex items-center gap-1 text-xs text-muted">
              <Highlighter className="size-3.5" aria-hidden /> Select text to highlight
            </span>
          </div>
          <div ref={passageRef} onMouseUp={onMouseUp} onClick={onPassageClick} className="h-[calc(100%-45px)] overflow-y-auto px-8 py-6">
            {sections.map((s) => (
              <div key={s.number} className={s.number === cur ? "" : "hidden"}>
                <p className="mb-3 font-sans text-sm text-muted">
                  You should spend about 20 minutes on Questions {s.groups[0].questions[0].number}–{s.groups[s.groups.length - 1].questions.at(-1)!.number}, which are based on Reading Passage {s.number}.
                </p>
                <Passage passage={s.passage} />
              </div>
            ))}
          </div>
          {tool && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={highlight} style={{ left: tool.x, top: tool.y }} className="fixed z-40 -translate-x-1/2 -translate-y-full rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white shadow-lg">
              Highlight
            </button>
          )}
        </div>
        <div className="min-h-0 overflow-y-auto px-6 py-5">
          <div className="mx-auto max-w-2xl space-y-5">
            {section.groups.map((g) => (
              <QuestionGroupView
                key={g.id}
                group={g}
                answers={answers}
                onChange={(n, v) => setAnswers((a) => ({ ...a, [n]: v }))}
                paragraphLabels={labels}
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
      </div>
      <QuestionPalette
        items={allQs}
        answered={(n) => !!answers[n]?.trim()}
        flagged={flags}
        currentGroup={cur}
        groupLabel="Passage"
        onGroup={setCur}
        onJump={(n, g) => {
          setCur(g);
          setTimeout(() => document.getElementById(`q-${n}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 50);
        }}
      >
        <Button onClick={() => setConfirm(true)}>{practice ? "Finish" : "Submit"}</Button>
      </QuestionPalette>
      {confirm && <SubmitDialog unanswered={unanswered} flagged={flags.size} busy={busy} practice={practice} onCancel={() => setConfirm(false)} onConfirm={submit} />}
    </div>
  );
}
