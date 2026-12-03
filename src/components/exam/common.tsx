"use client";
import clsx from "clsx";
import { Clock, Flag } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { fmtTime } from "@/lib/client";
import { Button } from "../ui";
import type { Skill } from "@/lib/types";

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

const SKILL_TITLE: Record<Skill, string> = { listening: "Listening", reading: "Reading", writing: "Writing", speaking: "Speaking" };

export function ExamHeader({ skill, title, left, total, practice, right, warnAt = 600 }: { skill: Skill; title?: string; left?: number | null; total?: number; practice?: boolean; right?: ReactNode; warnAt?: number }) {
  const warn = left != null && left <= warnAt;
  const crit = left != null && left <= 60;
  return (
    <header className="flex items-center gap-4 border-b border-line bg-surface px-5 py-2.5">
      <div className="flex items-center gap-3">
        <span className="rounded-md bg-ink px-2 py-1 text-xs font-bold tracking-wide text-white">IELTS</span>
        <div className="leading-tight">
          <p className="text-sm font-semibold">{title ?? SKILL_TITLE[skill]}</p>
          <p className="text-xs text-muted">{practice ? "Practice mode" : "Exam mode"} · Test taker</p>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-4">
        {right}
        {left != null && (
          <div
            className={clsx("flex items-center gap-2 rounded-lg px-3 py-1.5 font-mono text-lg font-semibold tabular-nums", crit ? "timer-urgent bg-bad text-white" : warn ? "bg-warn-bg text-warn" : "bg-bg text-ink")}
            role="timer"
            aria-label={`${Math.ceil(left / 60)} minutes remaining`}
          >
            <Clock className="size-4" aria-hidden />
            {fmtTime(left)}
            {total != null && <span className="text-xs font-normal opacity-60">/ {Math.round(total / 60)} min</span>}
          </div>
        )}
      </div>
    </header>
  );
}

export interface PaletteItem {
  n: number;
  group: number; // part / passage number
}

export function QuestionPalette({
  items,
  answered,
  flagged,
  currentGroup,
  groupLabel,
  onJump,
  onGroup,
  children,
}: {
  items: PaletteItem[];
  answered: (n: number) => boolean;
  flagged: Set<number>;
  currentGroup: number;
  groupLabel: string;
  onJump: (n: number, group: number) => void;
  onGroup: (g: number) => void;
  children?: ReactNode;
}) {
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <footer className="border-t border-line bg-surface px-4 py-2">
      <div className="flex items-center gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto">
          {groups.map((g) => {
            const its = items.filter((i) => i.group === g);
            const done = its.filter((i) => answered(i.n)).length;
            const active = g === currentGroup;
            return (
              <div key={g} className={clsx("flex shrink-0 items-center gap-1.5 rounded-xl px-2 py-1", active && "bg-brand-50 ring-1 ring-brand/30")}>
                <button type="button" onClick={() => onGroup(g)} className="mr-1 text-xs font-semibold text-muted hover:text-ink" aria-label={`Go to ${groupLabel} ${g}`}>
                  {groupLabel} {g}
                  <span className="ml-1 font-normal">
                    {done}/{its.length}
                  </span>
                </button>
                {its.map((i) => (
                  <button
                    key={i.n}
                    type="button"
                    onClick={() => onJump(i.n, g)}
                    aria-label={`Question ${i.n}${answered(i.n) ? ", answered" : ""}${flagged.has(i.n) ? ", flagged" : ""}`}
                    className={clsx(
                      "relative grid h-7 min-w-7 place-items-center rounded-md border px-1 text-xs font-semibold tabular-nums transition-colors",
                      answered(i.n) ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-muted hover:border-ink",
                    )}
                  >
                    {i.n}
                    {flagged.has(i.n) && <Flag className="absolute -right-1 -top-1.5 size-3 text-warn" fill="currentColor" aria-hidden />}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        {children}
      </div>
    </footer>
  );
}

export function SubmitDialog({ unanswered, flagged, onCancel, onConfirm, busy, practice }: { unanswered: number; flagged: number; onCancel: () => void; onConfirm: () => void; busy: boolean; practice?: boolean }) {
  return (
    <div className="backdrop-in fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" role="dialog" aria-modal="true" aria-labelledby="submit-title">
      <div className="scale-in w-full max-w-md rounded-2xl bg-surface p-6 shadow-xl">
        <h2 id="submit-title" className="text-lg font-semibold">
          {practice ? "Finish this practice?" : "Submit this section?"}
        </h2>
        <div className="mt-2 space-y-1 text-sm text-muted">
          {unanswered > 0 ? (
            <p className="font-medium text-bad">
              You have {unanswered} unanswered question{unanswered > 1 ? "s" : ""}. In IELTS there is no negative marking — always make a guess.
            </p>
          ) : (
            <p className="font-medium text-good">All questions answered.</p>
          )}
          {flagged > 0 && <p>{flagged} question(s) are flagged for review.</p>}
          {!practice && <p>You cannot return to this section after submitting.</p>}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Go back
          </Button>
          <Button onClick={onConfirm} loading={busy}>
            Submit
          </Button>
        </div>
      </div>
    </div>
  );
}

export function IntroScreen({ skill, heading, minutes, rules, children, onStart, startLabel = "Start", busy }: { skill: Skill; heading: string; minutes?: number; rules: string[]; children?: ReactNode; onStart: () => void; startLabel?: string; busy?: boolean }) {
  return (
    <div className="grid min-h-screen place-items-center bg-bg p-6">
      <div className="rise w-full max-w-2xl rounded-2xl border border-line bg-surface p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">IELTS · {SKILL_TITLE[skill]}</p>
        <h1 className="mt-1 text-2xl font-semibold">{heading}</h1>
        {minutes != null && <p className="mt-1 text-muted">Time allowed: {minutes} minutes</p>}
        <ul className="mt-5 space-y-2 text-sm">
          {rules.map((r, i) => (
            <li key={i} className="slide-left flex gap-2.5" style={{ animationDelay: `${120 + i * 70}ms` }}>
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
              <span>{r}</span>
            </li>
          ))}
        </ul>
        {children}
        <div className="mt-7">
          <Button size="lg" onClick={onStart} loading={busy}>
            {startLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function useStableCallback<A extends unknown[], R>(fn: (...a: A) => R) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  return useCallback((...a: A) => ref.current(...a), []);
}

export function ElapsedClock({ start }: { start: number }) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - start) / 1000));
  return (
    <span className="font-mono text-sm tabular-nums text-muted">
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")} elapsed
    </span>
  );
}
