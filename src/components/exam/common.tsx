"use client";
import clsx from "clsx";
import { Check, ChevronLeft, ChevronRight, Clock, HelpCircle, Loader2, Menu, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useHighlighter } from "./highlight";

export interface SectionPayload {
  answers?: Record<string, string>;
  flags?: number[];
  writing?: Record<string, string>;
  timeSpentSec?: number;
}

export interface SectionProps {
  attemptId: string;
  sectionIndex: number;
  practice: boolean;
  initial: SectionPayload & { startedAt?: string };
  onSubmit: (p: SectionPayload) => Promise<void>;
  /** Marks the section as started on the server; resolves with the ISO start time. */
  onStart: () => Promise<string>;
  /** Called for every autosave so the parent can persist progress. */
  onSave: (p: SectionPayload) => void;
}

// ───────────────────────── Test taker details ─────────────────────────

export const ExamInfo = createContext<{ name: string; id: string; practice: boolean }>({ name: "Test taker", id: "—", practice: false });

// ───────────────────────── Timing & saving ─────────────────────────

/** Counts down to a deadline (epoch ms). */
export function useCountdown(deadline: number | null, onExpire: () => void) {
  const [left, setLeft] = useState(() => (deadline ? Math.max(0, Math.round((deadline - Date.now()) / 1000)) : 0));
  const expired = useRef(false);
  const cb = useRef(onExpire);
  useEffect(() => {
    cb.current = onExpire;
  });
  useEffect(() => {
    if (!deadline) return;
    expired.current = false;
    const tick = () => {
      const s = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setLeft(s);
      if (s <= 0 && !expired.current) {
        expired.current = true;
        cb.current();
      }
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [deadline]);
  return left;
}

/** Calls `save` every `ms` while enabled and on tab hide. Keep disabled until the student has pressed Start. */
export function useAutosave(getPayload: () => SectionPayload, save: (p: SectionPayload) => void, ms = 8000, enabled = true) {
  const get = useRef(getPayload);
  const sv = useRef(save);
  useEffect(() => {
    get.current = getPayload;
    sv.current = save;
  });
  useEffect(() => {
    if (!enabled) return;
    const run = () => sv.current(get.current());
    const t = setInterval(run, ms);
    const vis = () => document.visibilityState === "hidden" && run();
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", run);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", run);
      run();
    };
  }, [ms, enabled]);
}

export function useStableCallback<A extends unknown[], R>(fn: (...a: A) => R) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  return useCallback((...a: A) => ref.current(...a), []);
}

// ───────────────────────── Display options (contrast, text size) ─────────────────────────

type Contrast = "bw" | "wb" | "yb";
interface ExamSettings {
  contrast: Contrast;
  size: 1 | 2 | 3;
}
const SETTINGS_KEY = "ielts-exam-display";
const CONTRAST_CLASS: Record<Contrast, string> = { bw: "", wb: "exam-ct-wob", yb: "exam-ct-yob" };

function useExamSettings() {
  const [s, setS] = useState<ExamSettings>(() => {
    if (typeof window === "undefined") return { contrast: "bw", size: 1 };
    try {
      return { contrast: "bw", size: 1, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<ExamSettings>) };
    } catch {
      return { contrast: "bw", size: 1 };
    }
  });
  const update = (p: Partial<ExamSettings>) =>
    setS((cur) => {
      const next = { ...cur, ...p };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      return next;
    });
  return [s, update] as const;
}

// ───────────────────────── The exam frame ─────────────────────────

export function ExamShell({
  timer,
  tools,
  instructions,
  footer,
  children,
}: {
  timer?: ReactNode;
  tools?: ReactNode;
  instructions?: { heading: string; text: ReactNode; aside?: ReactNode };
  footer?: ReactNode;
  children: ReactNode;
}) {
  const info = useContext(ExamInfo);
  const [settings, setSettings] = useExamSettings();
  const [help, setHelp] = useState(false);
  const [opts, setOpts] = useState(false);
  const hl = useHighlighter();

  return (
    <div className={clsx("exam flex h-dvh flex-col overflow-hidden", CONTRAST_CLASS[settings.contrast], `exam-fs-${settings.size}`)} onContextMenu={hl.onContextMenu} onClick={hl.onClick}>
      <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-exam-line px-4 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 border-l-4 border-accent pl-2 text-[17px] font-black leading-none tracking-tight">
            IELTS<span className="font-normal"> Mock</span>
          </span>
          <span className="hidden min-w-0 border-l border-exam-line pl-3 leading-tight sm:block">
            <span className="block truncate text-[13px] font-bold">{info.name}</span>
            <span className="block truncate text-[12px] text-exam-muted">
              Test taker ID {info.id}
              {info.practice ? " · Practice" : ""}
            </span>
          </span>
        </div>
        <div className="flex justify-center">{timer}</div>
        <div className="flex items-center justify-end gap-1">
          {tools}
          <button type="button" onClick={() => setHelp(true)} className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-bold hover:bg-exam-soft" aria-label="Help">
            <HelpCircle className="size-[18px]" aria-hidden /> <span className="hidden md:inline">Help</span>
          </button>
          <div className="relative">
            <button type="button" onClick={() => setOpts((o) => !o)} aria-expanded={opts} aria-haspopup="menu" className="flex items-center px-2.5 py-1.5 hover:bg-exam-soft" aria-label="Options: contrast and text size">
              <Menu className="size-5" aria-hidden />
            </button>
            {opts && (
              <>
                <div className="fixed inset-0 z-40" onMouseDown={() => setOpts(false)} aria-hidden />
                <div className="absolute right-0 top-full z-50 mt-1 w-64 border border-exam-fg bg-exam-bg p-3 text-sm shadow-[0_4px_14px_rgba(0,0,0,0.25)]" role="menu">
                  <p className="mb-1.5 font-bold">Contrast</p>
                  {(
                    [
                      ["bw", "Black on white"],
                      ["wb", "White on black"],
                      ["yb", "Yellow on black"],
                    ] as const
                  ).map(([k, label]) => (
                    <OptionRow key={k} checked={settings.contrast === k} onClick={() => setSettings({ contrast: k })}>
                      {label}
                    </OptionRow>
                  ))}
                  <p className="mb-1.5 mt-3 font-bold">Text size</p>
                  {(
                    [
                      [1, "Standard"],
                      [2, "Large"],
                      [3, "Extra large"],
                    ] as const
                  ).map(([k, label]) => (
                    <OptionRow key={k} checked={settings.size === k} onClick={() => setSettings({ size: k })}>
                      {label}
                    </OptionRow>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {instructions && (
        <div className="shrink-0 px-4 pt-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border border-exam-line bg-exam-soft px-4 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="font-bold">{instructions.heading}</p>
              <p className="text-[15px]">{instructions.text}</p>
            </div>
            {instructions.aside}
          </div>
        </div>
      )}

      <main className="min-h-0 flex-1">{children}</main>
      {footer}
      {hl.overlay}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
    </div>
  );
}

function OptionRow({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} onClick={onClick} className="flex w-full items-center gap-2.5 px-1.5 py-1 text-left hover:bg-exam-soft">
      <Radio checked={checked} />
      {children}
    </button>
  );
}

/** A plain round radio mark, drawn in the current exam colours. */
export function Radio({ checked }: { checked: boolean }) {
  return (
    <span className="grid size-[1.05em] shrink-0 place-items-center rounded-full border-2 border-exam-fg bg-exam-input" aria-hidden>
      {checked && <span className="size-[0.5em] rounded-full bg-exam-fg" />}
    </span>
  );
}

export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <span className="grid size-[1.05em] shrink-0 place-items-center border-2 border-exam-fg bg-exam-input" aria-hidden>
      {checked && <Check className="size-[0.8em] text-exam-fg" strokeWidth={4} />}
    </span>
  );
}

/** "38 minutes left". Turns bold red at 10 minutes and flashes at 10 and 5 minutes. Click to hide. */
export function ExamTimer({ left }: { left: number }) {
  const [hidden, setHidden] = useState(false);
  const mins = Math.ceil(left / 60);
  const text = left > 60 ? `${mins} minute${mins === 1 ? "" : "s"} left` : `${left} second${left === 1 ? "" : "s"} left`;
  const low = left <= 600;
  const flash = (left <= 600 && left > 594) || (left <= 300 && left > 294) || (left <= 60 && left > 0);
  return (
    <button
      type="button"
      onClick={() => setHidden((h) => !h)}
      title={hidden ? "Show the time" : "Hide the time"}
      className={clsx("flex items-center gap-2 px-3 py-1 text-[15px] tabular-nums", low && !hidden && "font-bold text-bad", flash && !hidden && "animate-pulse")}
      role="timer"
      aria-live="off"
      aria-label={hidden ? "Timer hidden. Show the time" : text}
    >
      <Clock className="size-4" aria-hidden />
      {hidden ? <span className="text-exam-muted">Show time</span> : text}
    </button>
  );
}

/** Status text in the timer slot (Listening, Speaking). */
export function ExamStatus({ children }: { children: ReactNode }) {
  return <span className="flex items-center gap-2 px-3 py-1 text-[15px]">{children}</span>;
}

export function ElapsedClock({ start }: { start: number }) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - start) / 1000));
  return (
    <ExamStatus>
      <Clock className="size-4" aria-hidden /> Practice · {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")} elapsed
    </ExamStatus>
  );
}

// ───────────────────────── Two panes with a draggable divider ─────────────────────────

export function SplitPane({ left, right, leftLabel, rightLabel }: { left: ReactNode; right: ReactNode; leftLabel: string; rightLabel: string }) {
  const [ratio, setRatio] = useState(0.5);
  const ref = useRef<HTMLDivElement>(null);
  const drag = (e: React.PointerEvent) => {
    e.preventDefault();
    const el = ref.current;
    if (!el) return;
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      setRatio(Math.min(0.8, Math.max(0.2, (ev.clientX - r.left) / r.width)));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.userSelect = "";
    };
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return (
    <div ref={ref} className="flex h-full min-h-0 flex-col lg:flex-row">
      <section aria-label={leftLabel} className="min-h-0 flex-1 overflow-y-auto lg:flex-none" style={{ flexBasis: `${ratio * 100}%` }}>
        {left}
      </section>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the panels"
        aria-valuenow={Math.round(ratio * 100)}
        aria-valuemin={20}
        aria-valuemax={80}
        tabIndex={0}
        onPointerDown={drag}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setRatio((r) => Math.max(0.2, r - 0.05));
          if (e.key === "ArrowRight") setRatio((r) => Math.min(0.8, r + 0.05));
        }}
        className="hidden w-2.5 shrink-0 cursor-col-resize items-center justify-center border-x border-exam-line bg-exam-soft lg:flex"
      >
        <span className="flex h-9 w-5 items-center justify-center border border-exam-line bg-exam-bg" aria-hidden>
          <ChevronLeft className="-mr-1 size-3" />
          <ChevronRight className="-ml-1 size-3" />
        </span>
      </div>
      <section aria-label={rightLabel} className="min-h-0 flex-1 overflow-y-auto border-t border-exam-line lg:border-t-0">
        {right}
      </section>
    </div>
  );
}

// ───────────────────────── Question navigation ─────────────────────────

export interface PaletteItem {
  n: number;
  group: number; // part / passage number
}

/** Scrolls to a question and puts the cursor in it. */
function focusQuestion(n: number) {
  const el = document.getElementById(`q-${n}`) ?? document.querySelector<HTMLElement>(`[data-qall~="${n}"]`);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  const f = el.matches("input, select, textarea, button") ? el : el.querySelector<HTMLElement>("input, select, textarea, button");
  f?.focus({ preventScroll: true });
}

/** Tracks the current question (blue in the footer), and moves between questions and parts. */
export function useQuestionNav(items: PaletteItem[], setGroup: (g: number) => void) {
  const [current, setCurrent] = useState(items[0]?.n ?? 1);
  const go = (n: number) => {
    const it = items.find((i) => i.n === n);
    if (!it) return;
    setCurrent(n);
    setGroup(it.group);
    setTimeout(() => focusQuestion(n), 40);
  };
  const step = (d: 1 | -1) => {
    const i = items.findIndex((x) => x.n === current);
    const nx = items[i + d];
    if (nx) go(nx.n);
  };
  const goPart = (g: number) => {
    const first = items.find((i) => i.group === g);
    setGroup(g);
    if (first) setCurrent(first.n);
  };
  // The question you click or type in becomes the current one.
  const track = (e: React.SyntheticEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-q]");
    if (el) setCurrent(Number(el.dataset.q));
  };
  return { current, setCurrent, go, step, goPart, zone: { onFocusCapture: track, onPointerDownCapture: track } };
}

export interface NavPart {
  number: number;
  label: string;
  questions: number[];
  /** Shown instead of "x of y" (e.g. a word count in Writing). */
  extra?: string;
}

/**
 * The footer of the computer-delivered test: every part, the question numbers of the current part,
 * a Review box for the current question, previous / next, and the ✓ submit button.
 */
export function ExamNav({
  parts,
  part,
  current,
  answered,
  review,
  onPart,
  onQuestion,
  onToggleReview,
  onPrev,
  onNext,
  onSubmit,
  submitLabel = "Submit",
}: {
  parts: NavPart[];
  part: number;
  current?: number;
  answered?: (n: number) => boolean;
  review?: Set<number>;
  onPart: (p: number) => void;
  onQuestion?: (n: number) => void;
  onToggleReview?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onSubmit: () => void;
  submitLabel?: string;
}) {
  return (
    <footer className="flex shrink-0 items-stretch border-t border-exam-line bg-exam-bg text-[14px]">
      {onToggleReview && current != null && (
        <label className="flex shrink-0 cursor-pointer select-none items-center gap-2 border-r border-exam-line px-3" title="Mark the current question so you can come back to it">
          <input type="checkbox" className="sr-only" checked={!!review?.has(current)} onChange={onToggleReview} />
          <CheckMark checked={!!review?.has(current)} />
          Review
        </label>
      )}
      <nav aria-label="Questions" className="flex min-w-0 flex-1 overflow-x-auto">
        {parts.map((p) => {
          const done = p.questions.filter((n) => answered?.(n)).length;
          if (p.number !== part)
            return (
              <button key={p.number} type="button" onClick={() => onPart(p.number)} className="flex shrink-0 items-center gap-2 border-r border-exam-line px-4 py-2.5 hover:bg-exam-soft">
                <b>{p.label}</b>
                <span className="text-exam-muted">{p.extra ?? `${done} of ${p.questions.length}`}</span>
              </button>
            );
          return (
            <div key={p.number} className="flex shrink-0 items-center gap-3 border-r border-exam-line bg-exam-soft px-3 py-2">
              <b className="whitespace-nowrap">{p.label}</b>
              {p.questions.length > 0 ? (
                <div className="flex gap-1">
                  {p.questions.map((n) => {
                    const isCur = n === current;
                    const isDone = !!answered?.(n);
                    const isRev = !!review?.has(n);
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => onQuestion?.(n)}
                        aria-current={isCur ? "true" : undefined}
                        aria-label={`Question ${n}${isDone ? ", answered" : ", not answered"}${isRev ? ", marked for review" : ""}`}
                        className={clsx(
                          "grid h-7 min-w-7 place-items-center border px-1 font-bold tabular-nums",
                          isRev ? "rounded-full" : "rounded-none",
                          isCur ? "border-exam-accent bg-exam-accent text-exam-accent-fg" : "border-exam-fg/50 bg-exam-bg hover:border-exam-fg",
                          isDone && !isCur && "shadow-[inset_0_-3px_0_var(--x-fg)]",
                        )}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className="text-exam-muted">{p.extra}</span>
              )}
              {p.questions.length > 0 && (
                <span className="whitespace-nowrap text-exam-muted">
                  {done} of {p.questions.length}
                </span>
              )}
            </div>
          );
        })}
      </nav>
      <div className="flex shrink-0 items-center gap-1.5 px-3">
        {onPrev && (
          <button type="button" onClick={onPrev} aria-label="Previous question" className="grid size-9 place-items-center bg-exam-btn text-exam-btn-fg hover:opacity-85">
            <ChevronLeft className="size-5" aria-hidden />
          </button>
        )}
        {onNext && (
          <button type="button" onClick={onNext} aria-label="Next question" className="grid size-9 place-items-center bg-exam-btn text-exam-btn-fg hover:opacity-85">
            <ChevronRight className="size-5" aria-hidden />
          </button>
        )}
        <button type="button" onClick={onSubmit} className="ml-1.5 flex h-9 items-center gap-1.5 border-2 border-exam-fg px-3 font-bold hover:bg-exam-soft">
          <Check className="size-4" strokeWidth={3} aria-hidden /> {submitLabel}
        </button>
      </div>
    </footer>
  );
}

// ───────────────────────── Screens and dialogs ─────────────────────────

export function ExamButton({ children, onClick, busy, disabled, variant = "solid", className }: { children: ReactNode; onClick?: () => void; busy?: boolean; disabled?: boolean; variant?: "solid" | "outline"; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      className={clsx(
        "inline-flex items-center justify-center gap-2 px-5 py-2.5 text-[15px] font-bold disabled:cursor-not-allowed disabled:opacity-50",
        variant === "solid" ? "bg-exam-btn text-exam-btn-fg hover:opacity-85" : "border-2 border-exam-fg hover:bg-exam-soft",
        className,
      )}
    >
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** The instruction page shown before each part of the test, laid out like the real one. */
export function IntroScreen({
  heading,
  time,
  instructions,
  information,
  notes,
  children,
  onStart,
  startLabel = "Start test",
  busy,
}: {
  heading: string;
  time?: string;
  instructions: string[];
  information: string[];
  /** How this practice version works (highlighting, review, etc.). */
  notes?: string[];
  children?: ReactNode;
  onStart: () => void | Promise<void>;
  startLabel?: string;
  busy?: boolean;
}) {
  const [starting, setStarting] = useState(false);
  return (
    <ExamShell>
      <div className="h-full overflow-y-auto">
        <div className="x-content mx-auto max-w-3xl px-6 py-10">
          <h1 className="text-[1.6em] font-bold leading-tight">{heading}</h1>
          {time && <p className="mt-1">Time: {time}</p>}
          <h2 className="mt-7 text-[0.95em] font-bold uppercase tracking-wide">Instructions to test takers</h2>
          <ul className="mt-2 list-disc space-y-1 pl-6">
            {instructions.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <h2 className="mt-6 text-[0.95em] font-bold uppercase tracking-wide">Information for test takers</h2>
          <ul className="mt-2 list-disc space-y-1 pl-6">
            {information.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {notes && notes.length > 0 && (
            <div className="mt-6 border border-exam-line bg-exam-soft px-5 py-4 text-[0.92em]">
              <p className="font-bold">Using this test</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {notes.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          {children}
          <div className="mt-8">
            <ExamButton
              busy={busy || starting}
              onClick={async () => {
                setStarting(true);
                try {
                  await onStart();
                } finally {
                  setStarting(false);
                }
              }}
            >
              {startLabel}
            </ExamButton>
          </div>
        </div>
      </div>
    </ExamShell>
  );
}

export function SubmitDialog({ unanswered, flagged, onCancel, onConfirm, busy, practice, unit = "question" }: { unanswered: number; flagged: number; onCancel: () => void; onConfirm: () => void; busy: boolean; practice?: boolean; unit?: string }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-labelledby="submit-title">
      <div className="w-full max-w-md border-2 border-exam-fg bg-exam-bg p-6 text-exam-fg">
        <div className="flex items-start justify-between gap-3">
          <h2 id="submit-title" className="text-lg font-bold">
            {practice ? "Finish this practice?" : "Submit your answers?"}
          </h2>
          <button type="button" onClick={onCancel} aria-label="Close" className="p-1 hover:bg-exam-soft">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="mt-3 space-y-1.5 text-[15px]">
          {unanswered > 0 ? (
            <p>
              <b>
                {unanswered} {unit}
                {unanswered > 1 ? "s are" : " is"} not answered.
              </b>{" "}
              {unit === "question" ? "There is no penalty for a wrong answer, so it is always worth guessing." : "An empty or very short answer scores very low."}
            </p>
          ) : (
            <p>You have answered every {unit}.</p>
          )}
          {flagged > 0 && (
            <p>
              {flagged} question{flagged > 1 ? "s are" : " is"} marked for review.
            </p>
          )}
          {!practice && <p>You cannot return to this part after you submit.</p>}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <ExamButton variant="outline" onClick={onCancel} disabled={busy}>
            Go back
          </ExamButton>
          <ExamButton onClick={onConfirm} busy={busy}>
            Submit
          </ExamButton>
        </div>
      </div>
    </div>
  );
}

function HelpDialog({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const rows: [string, string][] = [
    ["Moving around", "Click a question number at the bottom of the screen to go to it. Use the arrow buttons to go to the previous or next question. Click another part to see its questions. Your answers are kept when you move."],
    ["Question numbers", "The current question is shown in blue. A line under a number means it has an answer. A round number is marked for review."],
    ["Review", "Tick Review at the bottom left to mark the current question, so you can find it again before you submit."],
    ["Highlighting", "Select text with the mouse, right-click and choose Highlight. Right-click a highlight and choose Clear to remove it, or Clear all."],
    ["Notes", "Select text, right-click and choose Notes, then type. The text turns blue. Click it to read, change or delete the note."],
    ["Timer", "The time left is shown at the top. Click it to hide or show it. It turns red when 10 minutes are left."],
    ["Options", "Use the menu button at the top right to change the colours (contrast) or make the text larger."],
    ["Panels", "In Reading and Writing, drag the bar between the two panels to make one wider."],
    ["Finishing", "Click Submit at the bottom right when you have finished. When the time runs out, your answers are submitted automatically."],
  ];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-labelledby="help-title" onMouseDown={onClose}>
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto border-2 border-exam-fg bg-exam-bg p-6 text-exam-fg" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h2 id="help-title" className="text-lg font-bold">
            Help
          </h2>
          <button type="button" onClick={onClose} aria-label="Close help" className="p-1 hover:bg-exam-soft">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <dl className="mt-3 divide-y divide-exam-line text-[15px]">
          {rows.map(([t, d]) => (
            <div key={t} className="grid gap-1 py-2.5 sm:grid-cols-[140px_1fr] sm:gap-4">
              <dt className="font-bold">{t}</dt>
              <dd>{d}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 text-right">
          <ExamButton onClick={onClose}>Close</ExamButton>
        </div>
      </div>
    </div>
  );
}
