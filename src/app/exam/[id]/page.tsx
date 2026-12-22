"use client";
import { ArrowRight, Check } from "lucide-react";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, useProfile } from "@/lib/client";
import type { Attempt, TestRecord } from "@/lib/types";
import { ErrorBox, Spinner } from "@/components/ui";
import { ListeningExam } from "@/components/exam/ListeningExam";
import { ReadingExam } from "@/components/exam/ReadingExam";
import { WritingExam } from "@/components/exam/WritingExam";
import { SpeakingExam } from "@/components/exam/SpeakingExam";
import { ExamButton, ExamInfo, ExamShell, type SectionPayload } from "@/components/exam/common";

/** A stable, readable test-taker ID made from the attempt id. */
function takerId(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const d = String(h).padStart(10, "0").slice(-10);
  return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
}

export default function ExamPage({ params }: PageProps<"/exam/[id]">) {
  const { id } = use(params);
  const router = useRouter();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [test, setTest] = useState<TestRecord | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [between, setBetween] = useState<{ finished: string; next: string } | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const saving = useRef(false);
  const profile = useProfile();
  const info = useMemo(
    () => ({ name: profile.data?.profile?.name || "Test taker", id: takerId(id), practice: attempt?.mode === "practice" }),
    [profile.data, id, attempt?.mode],
  );

  // Load attempt and decide which section to show.
  useEffect(() => {
    (async () => {
      try {
        const { attempt } = await api<{ attempt: Attempt }>(`/api/attempts/${id}`);
        setAttempt(attempt);
        const open = attempt.sections.findIndex((s) => s.status === "pending" || s.status === "in_progress");
        if (open === -1) return router.replace(`/results/${id}`);
        setIndex(open);
      } catch (e) {
        setError(e as ApiError);
      }
    })();
  }, [id, router]);

  // Load the test for the active section.
  useEffect(() => {
    if (!attempt || index == null) return;
    setTest(null);
    api<{ test: TestRecord }>(`/api/tests/${attempt.sections[index].testId}`)
      .then((r) => setTest(r.test))
      .catch((e) => setError(e as ApiError));
  }, [attempt, index]);

  const onSave = useCallback(
    (p: SectionPayload) => {
      if (index == null || saving.current) return;
      saving.current = true;
      fetch(`/api/attempts/${id}/sections/${index}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p), keepalive: true })
        .catch(() => {})
        .finally(() => (saving.current = false));
    },
    [id, index],
  );

  const onStart = useCallback(async () => {
    const { attempt: a } = await api<{ attempt: Attempt }>(`/api/attempts/${id}/sections/${index}?action=start`, { method: "POST" });
    return a.sections[index!].startedAt ?? new Date().toISOString();
  }, [id, index]);

  const onSubmit = useCallback(
    async (p: SectionPayload) => {
      try {
        const { attempt: a } = await api<{ attempt: Attempt }>(`/api/attempts/${id}/sections/${index}?action=submit`, { method: "POST", json: p });
        const next = a.sections.findIndex((s) => s.status === "pending" || s.status === "in_progress");
        if (next === -1) return router.replace(`/results/${id}`);
        setAttempt(a);
        setBetween({ finished: a.sections[index!].skill, next: a.sections[next].skill });
        setIndex(next);
        setTest(null);
      } catch (e) {
        setError(e as ApiError);
      }
    },
    [id, index, router],
  );

  const frame = (children: React.ReactNode) => (
    <ExamInfo.Provider value={info}>
      <ExamShell>{children}</ExamShell>
    </ExamInfo.Provider>
  );

  if (error)
    return frame(
      <div className="x-content mx-auto max-w-lg px-6 py-12">
        <ErrorBox error={error.message} details={error.details} />
        <ExamButton className="mt-4" variant="outline" onClick={() => router.push("/mock")}>
          Back to tests
        </ExamButton>
      </div>,
    );

  if (between) {
    const note: Record<string, string> = {
      reading: "Reading is next: 60 minutes, 3 passages, 40 questions.",
      writing: "Writing is next: 60 minutes, Task 1 (20 min) and Task 2 (40 min).",
      speaking: "The Speaking test is next. In the real exam it is a separate face-to-face interview, often on the same day or up to a week apart. Find a quiet spot and have your microphone ready.",
    };
    return frame(
      <div className="x-content mx-auto max-w-xl px-6 py-14">
        <p className="flex items-center gap-2 font-bold">
          <span className="grid size-7 place-items-center rounded-full bg-good text-white">
            <Check className="size-4" strokeWidth={3} aria-hidden />
          </span>
          {between.finished[0].toUpperCase() + between.finished.slice(1)} submitted
        </p>
        <p className="mt-4">{note[between.next]}</p>
        <p className="mt-2 text-exam-muted">Take a break if you need one. Nothing is timed until you start the next part.</p>
        <ExamButton className="mt-7" onClick={() => setBetween(null)}>
          Continue to {between.next} <ArrowRight className="size-4" aria-hidden />
        </ExamButton>
      </div>,
    );
  }

  if (!attempt || index == null || !test)
    return frame(
      <div className="grid h-full place-items-center">
        <Spinner label="Loading your test…" />
      </div>,
    );

  const sec = attempt.sections[index];
  const common = {
    key: `${attempt.id}-${index}`,
    attemptId: attempt.id,
    sectionIndex: index,
    practice: attempt.mode === "practice",
    initial: { answers: sec.answers, flags: sec.flags, writing: sec.writing, timeSpentSec: sec.timeSpentSec, startedAt: sec.startedAt },
    onSubmit,
    onSave,
    onStart,
    test,
  };
  const { key, ...props } = common;
  const view =
    sec.skill === "listening" ? (
      <ListeningExam key={key} {...props} />
    ) : sec.skill === "reading" ? (
      <ReadingExam key={key} {...props} />
    ) : sec.skill === "writing" ? (
      <WritingExam key={key} {...props} />
    ) : (
      <SpeakingExam key={key} {...props} />
    );
  return <ExamInfo.Provider value={info}>{view}</ExamInfo.Provider>;
}
