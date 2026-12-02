"use client";
import { ArrowRight } from "lucide-react";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/client";
import type { Attempt, TestRecord } from "@/lib/types";
import { Button, ErrorBox, Spinner } from "@/components/ui";
import { ListeningExam } from "@/components/exam/ListeningExam";
import { ReadingExam } from "@/components/exam/ReadingExam";
import { WritingExam } from "@/components/exam/WritingExam";
import { SpeakingExam } from "@/components/exam/SpeakingExam";
import type { SectionPayload } from "@/components/exam/common";

export default function ExamPage({ params }: PageProps<"/exam/[id]">) {
  const { id } = use(params);
  const router = useRouter();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [test, setTest] = useState<TestRecord | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [between, setBetween] = useState<{ finished: string; next: string } | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const saving = useRef(false);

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

  if (error)
    return (
      <div className="mx-auto max-w-lg p-8">
        <ErrorBox error={error.message} details={error.details} />
        <Button className="mt-4" variant="secondary" onClick={() => router.push("/mock")}>
          Back to tests
        </Button>
      </div>
    );

  if (between) {
    const note: Record<string, string> = {
      reading: "Reading is next: 60 minutes, 3 passages, 40 questions.",
      writing: "Writing is next: 60 minutes, Task 1 (20 min) and Task 2 (40 min).",
      speaking: "The Speaking test is next. In the real exam it is a separate face-to-face interview, often on the same day or up to a week apart. Find a quiet spot and have your microphone ready.",
    };
    return (
      <div className="grid min-h-screen place-items-center bg-bg p-6">
        <div className="scale-in w-full max-w-lg rounded-2xl border border-line bg-surface p-8 text-center">
          <span className="pop mx-auto grid size-16 place-items-center rounded-full bg-good-bg">
            <svg viewBox="0 0 24 24" className="size-9 text-good" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path className="check-draw" d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <h1 className="mt-3 text-xl font-semibold">{between.finished[0].toUpperCase() + between.finished.slice(1)} submitted</h1>
          <p className="mt-2 text-sm text-muted">{note[between.next]}</p>
          <p className="mt-1 text-sm text-muted">Take a moment if you need — nothing is timed until you press continue.</p>
          <Button size="lg" className="mt-6" onClick={() => setBetween(null)}>
            Continue to {between.next} <ArrowRight className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
    );
  }

  if (!attempt || index == null || !test)
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner label="Loading your exam…" />
      </div>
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
  switch (sec.skill) {
    case "listening":
      return <ListeningExam key={key} {...props} />;
    case "reading":
      return <ReadingExam key={key} {...props} />;
    case "writing":
      return <WritingExam key={key} {...props} />;
    case "speaking":
      return <SpeakingExam key={key} {...props} />;
  }
}
