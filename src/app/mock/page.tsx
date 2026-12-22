"use client";
import { Clock, Play, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, ApiError, runJob, useApi, useJob, useProfile, type TestSummary } from "@/lib/client";
import { bandLabel } from "@/lib/bands";
import type { Attempt, Module, Skill } from "@/lib/types";
import { SKILLS } from "@/lib/types";
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, SKILL_COLOR, SkillDot, Spinner } from "@/components/ui";

const TIMES: Record<Skill, string> = { listening: "30 min + 2 min", reading: "60 min", writing: "60 min", speaking: "11–14 min" };
const DESC: Record<Skill, string> = {
  listening: "4 recordings · 40 questions · AI voices with real accents",
  reading: "3 passages · 40 questions",
  writing: "Task 1 + Task 2 · AI examiner marks it",
  speaking: "3 parts · record your voice · AI examiner marks it",
};
const NEW = "__new__";

export default function MockPage() {
  const router = useRouter();
  const profile = useProfile();
  const tests = useApi<{ tests: TestSummary[]; stock?: { target: number; running: string | null } }>("/api/tests?purpose=mock");
  const attempts = useApi<{ attempts: { status: string; sections: { testId: string; status: string; band: number | null }[] }[] }>("/api/attempts");
  const [stock, setStock] = useState(3);
  const stockJob = useJob(() => {
    void tests.reload();
  });
  // test id -> best band so far (null = started/finished without a band), only for tests the student has taken
  const taken = useMemo(() => {
    const m = new Map<string, number | null>();
    for (const a of attempts.data?.attempts ?? [])
      for (const s of a.sections)
        if (s.status === "completed" || s.status === "scoring") m.set(s.testId, Math.max(m.get(s.testId) ?? 0, s.band ?? 0) || null);
    return m;
  }, [attempts.data]);
  const [module, setModule] = useState<Module>("academic");
  const [choice, setChoice] = useState<Record<Skill, string>>({ listening: "", reading: "", writing: "", speaking: "" });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [tab, setTab] = useState<Skill>("reading");

  useEffect(() => {
    if (profile.data?.profile?.module) setModule(profile.data.profile.module);
  }, [profile.data]);

  const available = useMemo(() => {
    const all = tests.data?.tests ?? [];
    const by = {} as Record<Skill, TestSummary[]>;
    for (const s of SKILLS) {
      by[s] = all
        .filter((t) => t.skill === s && ((s === "listening" || s === "speaking") ? true : t.module === module))
        .sort((a, b) => {
          const ta = taken.has(a.id) ? 1 : 0;
          const tb = taken.has(b.id) ? 1 : 0;
          if (ta !== tb) return ta - tb; // tests you haven't taken first
          return a.source === b.source ? b.createdAt.localeCompare(a.createdAt) : a.source === "seed" ? -1 : 1;
        });
    }
    return by;
  }, [tests.data, module, taken]);

  // Default selection: first built-in test, else generate new.
  useEffect(() => {
    if (!tests.data) return;
    setChoice((c) => {
      const next = { ...c };
      for (const s of SKILLS) if (!next[s] || (next[s] !== NEW && !available[s].some((t) => t.id === next[s]))) next[s] = available[s][0]?.id ?? NEW;
      return next;
    });
  }, [available, tests.data]);

  async function resolveTest(skill: Skill, sel: string): Promise<string> {
    if (sel !== NEW) return sel;
    setStatus(`Writing a new ${skill} test with AI…`);
    const job = await runJob("/api/tests", { kind: "mock", skill, module }, (m) => setStatus(`${skill[0].toUpperCase() + skill.slice(1)}: ${m}`));
    return job.result!.testId as string;
  }

  async function start(skills: Skill[], kind: Attempt["kind"], sel: Record<Skill, string>) {
    setBusy(true);
    setError(null);
    try {
      const sections: { skill: Skill; testId: string }[] = [];
      for (const s of skills) sections.push({ skill: s, testId: await resolveTest(s, sel[s]) });
      const { attempt } = await api<{ attempt: Attempt }>("/api/attempts", { method: "POST", json: { kind, module, sections } });
      router.push(`/exam/${attempt.id}`);
    } catch (e) {
      setError(e as ApiError);
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Mock tests"
        subtitle="Exam-realistic tests with the official timing, question types and band scoring. Take a full test (Listening → Reading → Writing → Speaking) or one section at a time."
        actions={
          <div className="inline-flex rounded-xl border border-line-strong bg-surface p-1" role="group" aria-label="Test module">
            {(["academic", "general"] as Module[]).map((m) => (
              <button key={m} onClick={() => setModule(m)} aria-pressed={module === m} className={`rounded-lg px-4 py-1.5 text-sm font-medium ${module === m ? "bg-brand text-white" : "text-muted hover:text-ink"}`}>
                {m === "academic" ? "Academic" : "General Training"}
              </button>
            ))}
          </div>
        }
      />
      {error && <div className="mb-4"><ErrorBox error={error.message} details={error.details} /></div>}

      <Card className="mb-8 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Full mock test</h2>
            <p className="flex items-center gap-1.5 text-sm text-muted"><Clock className="size-4" aria-hidden /> About 2 hours 45 minutes in total · same order as the real exam</p>
          </div>
          <Button size="lg" loading={busy} disabled={tests.loading} onClick={() => void start([...SKILLS], "full", choice)}>
            <Play className="size-4" aria-hidden /> Start full mock
          </Button>
        </div>
        {busy && status && <div className="mb-4"><Spinner label={`${status} (new tests take 1–3 minutes to write)`} /></div>}
        <div className="stagger grid gap-3 md:grid-cols-2">
          {SKILLS.map((s) => (
            <div key={s} className="rounded-xl border border-line p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="flex items-center gap-2 font-medium capitalize"><SkillDot skill={s} /> {s}</p>
                <span className="text-xs text-muted">{TIMES[s]}</span>
              </div>
              <select
                value={choice[s]}
                disabled={busy}
                onChange={(e) => setChoice((c) => ({ ...c, [s]: e.target.value }))}
                aria-label={`${s} test`}
                className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm"
              >
                {available[s].map((t) => (
                  <option key={t.id} value={t.id}>{t.source === "seed" ? "★ " : ""}{t.title}</option>
                ))}
                <option value={NEW}>Generate a brand-new test with AI</option>
              </select>
              <p className="mt-1.5 text-xs text-muted">{DESC[s]}</p>
            </div>
          ))}
        </div>
      </Card>

      <h2 className="mb-3 text-lg font-semibold">Single-section tests</h2>
      <div className="mb-4 flex gap-1 border-b border-line">
        {SKILLS.map((s) => (
          <button key={s} onClick={() => setTab(s)} aria-pressed={tab === s} className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-medium capitalize ${tab === s ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>
            <SkillDot skill={s} /> {s}
          </button>
        ))}
      </div>

      {tests.loading ? <Spinner /> : (
        <div key={tab} className="stagger space-y-2">
          {available[tab].length === 0 && <Empty title={`No ${tab} tests yet`}>Generate one below.</Empty>}
          {available[tab].map((t) => (
            <Card key={t.id} className="flex flex-wrap items-center gap-4 p-4">
              <span className="h-10 w-1 rounded-full" style={{ background: SKILL_COLOR[t.skill] }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{t.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                  {taken.has(t.id) ? <Badge tone="good">Taken{taken.get(t.id) ? ` · band ${bandLabel(taken.get(t.id))}` : ""}</Badge> : <Badge tone="warn">New</Badge>}
                  {t.source === "seed" ? <Badge tone="brand">Built-in · verified</Badge> : <Badge>AI-generated</Badge>}
                  {t.questions ? <span>{t.questions} questions</span> : null}
                  <span>{TIMES[t.skill]}</span>
                </p>
              </div>
              {t.source === "ai" && (
                <Button variant="ghost" size="sm" aria-label={`Delete ${t.title}`} onClick={async () => { await api(`/api/tests/${t.id}`, { method: "DELETE" }); await tests.reload(); }}>
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              )}
              <Button disabled={busy} onClick={() => void start([t.skill], "section", { ...choice, [t.skill]: t.id })}>Start</Button>
            </Card>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => void start([tab], "section", { ...choice, [tab]: NEW })}>
              Generate a new {tab} test and start
            </Button>
          </div>

          <Card className="mt-4 p-5">
            <h3 className="font-semibold">Stock up on fresh {tab} tests</h3>
            <p className="mt-1 text-sm text-muted">
              You have {available[tab].length} {tab} test{available[tab].length === 1 ? "" : "s"} ({available[tab].filter((t) => !taken.has(t.id)).length} not taken yet).
              Generate several more in the background — each one gets a different subject from the ones you already have
              {tab === "listening" ? ", and the audio is recorded too so they start instantly" : ""}. You can keep using the app meanwhile.
            </p>
            {!!tests.data?.stock?.target && (
              <p className="mt-2 text-sm text-muted">
                The app also keeps {tests.data.stock.target} untaken test{tests.data.stock.target > 1 ? "s" : ""} of each skill ready automatically, so there is always a fresh one waiting.
                {tests.data.stock.running && <span className="text-ink"> Now: {tests.data.stock.running.toLowerCase()}…</span>}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select value={stock} onChange={(e) => setStock(Number(e.target.value))} aria-label="How many tests" className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm">
                {[1, 3, 5, 10].map((n) => <option key={n} value={n}>{n} test{n > 1 ? "s" : ""}</option>)}
              </select>
              <Button loading={stockJob.running} onClick={() => void stockJob.start("/api/tests", { kind: "mock", skill: tab, module, count: stock, withAudio: tab === "listening" })}>
                Generate {stock} in background
              </Button>
              {stockJob.running && <span className="text-sm text-muted">{stockJob.job?.progress} <span className="text-faint">(≈ {tab === "reading" || tab === "listening" ? "3–5 min" : "20 s"} per test)</span></span>}
              {stockJob.job?.status === "done" && <Badge tone="good">Done — {String(stockJob.job.result?.count ?? "")} new tests added</Badge>}
            </div>
            {stockJob.job?.status === "error" && <div className="mt-3"><ErrorBox error={stockJob.job.error ?? "Failed"} details={stockJob.job.details} /></div>}
          </Card>
        </div>
      )}
    </div>
  );
}
