"use client";
import clsx from "clsx";
import { AlertTriangle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { api, fmtDate, useApi, type ApiError } from "@/lib/client";
import { bandMeaning, indicativeBand } from "@/lib/bands";
import { criterionLabel } from "@/lib/analytics";
import type { Attempt, AttemptSection, CriterionScore, ItemResult, ListeningContent, QuestionGroup, ReadingContent, SpeakingAssessment, TestRecord, WritingAssessment, WritingContent } from "@/lib/types";
import { QTYPE_LABEL } from "@/lib/types";
import { Badge, BandPill, Button, Card, ErrorBox, ProgressBar, ScorePill, SKILL_COLOR, SkillDot, Spinner } from "@/components/ui";
import { QuestionGroupView } from "@/components/QuestionGroupView";
import { Markdown } from "@/components/Markdown";
import { CountUp } from "@/components/CountUp";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Approximate CEFR level for an IELTS band. */
const cefr = (b: number) => (b >= 8.5 ? "C2" : b >= 7 ? "C1" : b >= 5.5 ? "B2" : b >= 4 ? "B1" : "A2");

export default function ResultsPage({ params }: PageProps<"/results/[id]">) {
  const { id } = use(params);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const { attempt } = await api<{ attempt: Attempt }>(`/api/attempts/${id}`);
        if (stop) return;
        setAttempt(attempt);
        if (attempt.sections.some((s) => s.status === "scoring")) timer = setTimeout(load, 3000);
      } catch (e) {
        setError(e as ApiError);
      }
    };
    void load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [id]);

  if (error) return <ErrorBox error={error.message} />;
  if (!attempt) return <Spinner label="Loading results…" />;

  const sections = attempt.sections;
  const sec = sections[Math.min(tab, sections.length - 1)];
  const full = attempt.kind === "full";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">{attempt.kind === "full" ? "Full mock test" : attempt.kind === "section" ? "Section test" : "Practice"} · {fmtDate(attempt.createdAt)}</p>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight">{attempt.title}</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/mock"><Button variant="secondary">Take another test</Button></Link>
          <Link href="/coach"><Button>Ask the coach</Button></Link>
        </div>
      </div>

      {full && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-brand px-5 py-3 text-white">
            <h2 className="font-semibold">Test results</h2>
            <p className="text-xs text-white/80">Practice test report · not an official IELTS result</p>
          </div>
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-6">
            {sections.map((s, i) => (
              <button key={i} onClick={() => setTab(i)} aria-pressed={tab === i} className={clsx("bg-surface px-4 py-4 text-left transition-colors hover:bg-bg", tab === i && "shadow-[inset_0_-3px_0_var(--color-brand)]")}>
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><SkillDot skill={s.skill} /> {cap(s.skill)}</p>
                <div className="mt-2.5">{s.status === "completed" ? <ScorePill band={s.result?.band} raw={s.result?.raw} total={s.result?.total} size="lg" count delay={120 + i * 90} /> : s.status === "scoring" ? <Spinner label="Marking…" /> : <Badge tone="bad">Error</Badge>}</div>
                <p className="mt-1.5 text-xs text-muted">{s.result?.raw != null ? `${s.result.raw}/${s.result.total} correct` : s.status === "completed" ? "AI examiner" : "\u00a0"}</p>
              </button>
            ))}
            <div className="bg-brand-50 px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand">Overall band score</p>
              <p className="mt-1.5 text-4xl font-bold tabular-nums text-brand">{attempt.overallBand != null ? <CountUp value={attempt.overallBand} decimals={1} /> : "…"}</p>
              <p className="mt-1 text-xs text-muted">{attempt.overallBand != null ? bandMeaning(attempt.overallBand) : "Waiting for AI marking"}</p>
            </div>
            <div className="bg-surface px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">CEFR level</p>
              <p className="mt-1.5 text-4xl font-bold">{attempt.overallBand != null ? cefr(attempt.overallBand) : "…"}</p>
              <p className="mt-1 text-xs text-muted">Approximate</p>
            </div>
          </div>
        </Card>
      )}

      {!full && sections.length > 1 && (
        <div className="flex gap-2">
          {sections.map((s, i) => (
            <Button key={i} variant={tab === i ? "primary" : "secondary"} size="sm" onClick={() => setTab(i)}>{cap(s.skill)}</Button>
          ))}
        </div>
      )}

      <SectionResult key={`${attempt.id}-${tab}`} attempt={attempt} index={Math.min(tab, sections.length - 1)} section={sec} />
    </div>
  );
}

function SectionResult({ attempt, index, section }: { attempt: Attempt; index: number; section: AttemptSection }) {
  const test = useApi<{ test: TestRecord }>(`/api/tests/${section.testId}?full=1`);
  if (section.status === "scoring")
    return (
      <Card className="p-8 text-center">
        <Spinner label={`The AI examiner is marking your ${section.skill} — this takes about a minute. You can leave this page; the result will be saved.`} />
      </Card>
    );
  if (section.status === "error")
    return (
      <Card className="space-y-3 p-6">
        <ErrorBox error="We could not finish marking this section." />
        <p className="text-sm text-muted">Your answers and recordings are safe. The marking service is probably busy — wait a minute and try again.</p>
        <Button onClick={async () => { await api(`/api/attempts/${attempt.id}/sections/${index}?action=retry`, { method: "POST" }); location.reload(); }}>Retry marking</Button>
      </Card>
    );
  if (section.status !== "completed" || !section.result) return <Card className="p-6 text-muted">This section was not completed.</Card>;
  if (test.loading) return <Spinner />;
  if (!test.data) return <ErrorBox error="Could not load the test." />;
  const t = test.data.test;
  if (section.skill === "reading" || section.skill === "listening") return <ObjectiveResult attempt={attempt} section={section} test={t} />;
  if (section.skill === "writing") return <WritingResult assessment={section.result.writing!} test={t} texts={section.writing ?? {}} />;
  return <SpeakingResult a={section.result.speaking!} attemptId={attempt.id} section={section} />;
}

// ───────────────────────── Listening / Reading ─────────────────────────
function ObjectiveResult({ attempt, section, test }: { attempt: Attempt; section: AttemptSection; test: TestRecord }) {
  const items = useMemo(() => section.result!.items ?? [], [section.result]);
  const map = useMemo(() => new Map(items.map((i) => [i.number, i])), [items]);
  const answers = section.answers ?? {};
  const raw = section.result!.raw ?? 0;
  const total = section.result!.total ?? items.length;
  const band = section.result!.band ?? indicativeBand(raw, total, section.skill as "reading" | "listening", attempt.module);
  const isFull = total >= 40;
  const [review, setReview] = useState<string | null>(attempt.aiReview ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const [filter, setFilter] = useState<"all" | "wrong">("all");

  const byType = useMemo(() => {
    const m = new Map<string, { c: number; t: number }>();
    for (const i of items) {
      const v = m.get(i.type) ?? { c: 0, t: 0 };
      v.t++;
      if (i.correct) v.c++;
      m.set(i.type, v);
    }
    return [...m.entries()].map(([type, v]) => ({ type, ...v })).sort((a, b) => a.c / a.t - b.c / b.t);
  }, [items]);

  const groups: { title: string; groups: QuestionGroup[] }[] =
    section.skill === "reading"
      ? (test.content as ReadingContent).sections.map((s) => ({ title: `Passage ${s.number}: ${s.passage.title}`, groups: s.groups }))
      : (test.content as ListeningContent).parts.map((p) => ({ title: `Part ${p.number}`, groups: p.groups }));

  // Question types whose questions stand alone and can be shown one by one.
  const SPLITTABLE = new Set(["tfng", "ynng", "mcq", "short_answer", "sentence_completion", "map_labelling", "matching_headings", "matching_information", "matching_features", "matching_sentence_endings"]);
  // Gap-fill groups that share one text (notes, forms, summaries, tables, flow-charts): each mistake is shown as its own
  // sentence — the line, sentence or table row that contains the gap — so only the wrong answers appear.
  const SHARED_TEXT = new Set(["note_completion", "form_completion", "summary_completion", "table_completion", "flow_chart_completion"]);
  const visibleGroup = (g: QuestionGroup): QuestionGroup | null => {
    if (filter === "all") return g;
    const wrong = g.questions.filter((q) => !map.get(q.number)?.correct);
    if (!wrong.length) return null;
    if (SPLITTABLE.has(g.type)) return { ...g, questions: wrong };
    if (SHARED_TEXT.has(g.type)) return gapsAsSentences(g, wrong);
    return g; // "choose TWO/THREE" groups share one stem and stay whole
  };
  const mistakeCount = items.filter((i) => !i.correct).length;

  return (
    <div className="space-y-5">
      <div className="stagger grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-muted">{cap(section.skill)} score</p>
          <p className="mt-1 text-4xl font-bold tabular-nums"><CountUp value={raw} /><span className="text-xl text-muted">/{total}</span></p>
          <div className="mt-3 flex items-center gap-3">
            <BandPill band={band} size="lg" />
            <div className="text-sm">
              <p className="font-medium">{isFull ? "Band score" : "Indicative band"}</p>
              <p className="text-muted">{isFull ? bandMeaning(band) : "Short drills give an estimate only"}</p>
            </div>
          </div>
        </Card>
        <Card className="p-5 md:col-span-2">
          <p className="mb-3 text-sm font-medium">Accuracy by question type</p>
          <div className="space-y-2">
            {byType.map((t) => (
              <div key={t.type} className="flex items-center gap-3 text-sm">
                <span className="w-56 shrink-0 truncate">{QTYPE_LABEL[t.type as keyof typeof QTYPE_LABEL]}</span>
                <ProgressBar value={t.c} max={t.t} color={t.c / t.t >= 0.75 ? "var(--color-good)" : t.c / t.t >= 0.5 ? "var(--color-warn)" : "var(--color-bad)"} />
                <span className="w-12 text-right tabular-nums text-muted">{t.c}/{t.t}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 font-semibold">AI debrief</p>
            <p className="text-sm text-muted">Finds patterns in your mistakes and tells you exactly what to practise next.</p>
          </div>
          {!review && (
            <Button loading={busy} onClick={async () => {
              setBusy(true); setErr(null);
              try { setReview((await api<{ review: string }>(`/api/attempts/${attempt.id}/review`, { method: "POST" })).review); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
            }}>Analyse my mistakes</Button>
          )}
        </div>
        {err && <div className="mt-3"><ErrorBox error={err.message} details={err.details} /></div>}
        {review && <div className="scale-in mt-3 rounded-md bg-brand-50/60 p-4 text-[15px]"><Markdown text={review} /></div>}
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Question review</h2>
        <div className="flex gap-1">
          <Button size="sm" variant={filter === "all" ? "primary" : "secondary"} onClick={() => setFilter("all")}>All</Button>
          <Button size="sm" variant={filter === "wrong" ? "primary" : "secondary"} onClick={() => setFilter("wrong")}>Mistakes only{mistakeCount > 0 ? ` (${mistakeCount})` : ""}</Button>
        </div>
      </div>
      {filter === "wrong" && mistakeCount === 0 && (
        <Card className="p-8 text-center">
          <p className="font-semibold text-good">No mistakes — a perfect score.</p>
          <p className="mt-1 text-sm text-muted">Switch back to “All” to review the questions.</p>
        </Card>
      )}
      {filter === "wrong" && mistakeCount > 0 && <p className="-mt-2 text-sm text-muted">Showing {mistakeCount} question{mistakeCount === 1 ? "" : "s"} you got wrong.</p>}
      {groups.map((sec) => {
        const shown = sec.groups.map(visibleGroup).filter((g): g is QuestionGroup => g !== null);
        if (!shown.length) return null;
        return (
          <div key={`${sec.title}-${filter}`} className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{sec.title}</h3>
            {shown.map((g) => (
              <div key={g.id} className="rounded-md border border-line bg-surface px-6 py-5">
                <QuestionGroupView group={g} answers={answers} results={map as Map<number, ItemResult>} />
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// ───────────────────────── Writing ─────────────────────────
function CriterionCard({ name, c }: { name: string; c: CriterionScore }) {
  return (
    <div className="rounded-md border border-line p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{criterionLabel(name)}</p>
        <BandPill band={c.band} size="sm" />
      </div>
      <p className="mt-2 text-sm text-muted">{c.comment}</p>
    </div>
  );
}

function ErrorList({ errors }: { errors: { original: string; correction: string; explanation: string; category: string }[] }) {
  if (!errors.length) return null;
  return (
    <div>
      <h4 className="mb-2 font-semibold">Mistakes to fix</h4>
      <ul className="space-y-2">
        {errors.map((e, i) => (
          <li key={i} className="rounded-md border border-line p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="warn">{e.category}</Badge>
              <s className="text-bad">{e.original}</s>
              <ArrowRight className="size-3.5 text-faint" aria-hidden />
              <b className="text-good">{e.correction}</b>
            </div>
            <p className="mt-1 text-muted">{e.explanation}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bullets({ title, items, tone }: { title: string; items: string[]; tone: "good" | "warn" }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className="mb-2 font-semibold">{title}</h4>
      <ul className="space-y-1.5 text-sm">
        {items.map((s, i) => (
          <li key={i} className="flex gap-2"><span className={clsx("mt-1.5 size-1.5 shrink-0 rounded-full", tone === "good" ? "bg-good" : "bg-warn")} aria-hidden />{s}</li>
        ))}
      </ul>
    </div>
  );
}

function WritingResult({ assessment, test, texts }: { assessment: WritingAssessment; test: TestRecord; texts: Record<string, string> }) {
  const tasks = (test.content as WritingContent).tasks;
  const [open, setOpen] = useState(assessment.tasks[0]?.taskNumber ?? 1);
  const ta = assessment.tasks.find((t) => t.taskNumber === open) ?? assessment.tasks[0];
  const task = tasks.find((t) => t.number === open);
  const [showImproved, setShowImproved] = useState(false);
  return (
    <div className="space-y-5">
      <div className="stagger grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-muted">Writing band</p>
          <div className="mt-2"><BandPill band={assessment.band} size="xl" /></div>
          <p className="mt-2 text-sm text-muted">{assessment.tasks.length > 1 ? "Task 2 counts double Task 1." : ""}</p>
        </Card>
        {assessment.tasks.map((t) => (
          <button key={t.taskNumber} onClick={() => setOpen(t.taskNumber)} className="text-left">
            <Card className={clsx("h-full p-5 transition-colors hover:bg-brand-50", open === t.taskNumber && "ring-2 ring-brand")}>
              <p className="text-sm text-muted">Task {t.taskNumber} · {t.wordCount} words</p>
              <div className="mt-2"><BandPill band={t.band} size="lg" /></div>
            </Card>
          </button>
        ))}
      </div>

      {ta && task && (
        <Card className="space-y-6 p-6">
          <div>
            <h3 className="text-lg font-semibold">Task {ta.taskNumber} — {task.taskType}</h3>
            <p className="mt-1 text-[15px]">{ta.examinerComment}</p>
          </div>
          <div className="stagger grid gap-3 md:grid-cols-2">
            {Object.entries(ta.criteria).map(([k, v]) => <CriterionCard key={k} name={k === "taskResponse" ? (ta.taskNumber === 1 ? "taskResponse" : "taskResponse") : k} c={v} />)}
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <Bullets title="What you did well" items={ta.strengths} tone="good" />
            <Bullets title="How to raise your band" items={ta.improvements} tone="warn" />
          </div>
          <ErrorList errors={ta.errors} />
          {ta.vocabularyUpgrades.length > 0 && (
            <div>
              <h4 className="mb-2 font-semibold">Vocabulary upgrades</h4>
              <div className="flex flex-wrap gap-2">
                {ta.vocabularyUpgrades.map((v, i) => (
                  <span key={i} className="rounded-lg bg-bg px-3 py-1.5 text-sm"><s className="text-muted">{v.original}</s> → <b>{v.better}</b></span>
                ))}
              </div>
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 font-semibold">Your response</h4>
              <div className="exam-text max-h-96 overflow-y-auto whitespace-pre-wrap rounded-md bg-bg p-4 text-[15px]">{texts[ta.taskNumber] || "(empty)"}</div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="font-semibold">Model rewrite (Band 8.5+)</h4>
                <Button size="sm" variant="ghost" onClick={() => setShowImproved(!showImproved)}>{showImproved ? "Hide" : "Show"}</Button>
              </div>
              {showImproved ? <div className="exam-text max-h-96 overflow-y-auto whitespace-pre-wrap rounded-md bg-good-bg p-4 text-[15px]">{ta.improvedVersion || "—"}</div> : <p className="rounded-md border border-dashed border-line-strong p-4 text-sm text-muted">Try improving your own answer first, then compare with the model.</p>}
            </div>
          </div>
        </Card>
      )}
      <p className="flex items-start gap-2 text-xs text-muted"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden /> AI marking is an estimate made against the public band descriptors. Real examiners can differ by about half a band; treat it as guidance and look for patterns across several attempts.</p>
    </div>
  );
}

// ───────────────────────── Speaking ─────────────────────────
function SpeakingResult({ a, attemptId, section }: { a: SpeakingAssessment; attemptId: string; section: AttemptSection }) {
  const recFor = (part: number, question: string) => section.recordings?.find((r) => r.part === part && r.question === question);
  return (
    <div className="space-y-5">
      <div className="stagger grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-muted">Speaking band</p>
          <div className="mt-2"><BandPill band={a.band} size="xl" /></div>
        </Card>
        <Card className="p-5 md:col-span-2">
          <p className="text-[15px]">{a.examinerComment}</p>
        </Card>
      </div>
      {a.metrics && (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-semibold">Measured from your recording</h3>
          </div>
          <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Speaking rate", `${a.metrics.wpm}`, "words / min (natural: 120–160)"],
              ["Words", `${a.metrics.words}`, `in ${a.metrics.durationSec}s`],
              ["Pauses ≥ 0.5 s", `${a.metrics.pauses}`, `${a.metrics.longPauses} longer than 1.5 s`],
              ["Longest pause", `${a.metrics.longestPauseSec}s`, `${Math.round(a.metrics.pauseRatio * 100)}% of speaking time`],
              ["Fillers", `${a.metrics.fillers}`, "um / uh / er"],
              ["Clarity", `${Math.round(a.metrics.avgConfidence * 100)}%`, "recogniser confidence"],
            ].map(([l, v, sub]) => (
              <div key={l} className="rounded-md bg-bg p-3">
                <p className="text-xs text-muted">{l}</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums">{v}</p>
                <p className="text-xs text-muted">{sub}</p>
              </div>
            ))}
          </div>
          {a.metrics.unclearWords.length > 0 && (
            <p className="mt-3 text-sm text-muted">Words that were hard to recognise (check your pronunciation): <b className="text-ink">{a.metrics.unclearWords.join(", ")}</b></p>
          )}
        </Card>
      )}
      <Card className="space-y-6 p-6">
        <div className="stagger grid gap-3 md:grid-cols-2">
          {Object.entries(a.criteria).map(([k, v]) => <CriterionCard key={k} name={k} c={v} />)}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Bullets title="What you did well" items={a.strengths} tone="good" />
          <Bullets title="How to raise your band" items={a.improvements} tone="warn" />
        </div>
        <Bullets title="Pronunciation notes" items={a.pronunciationNotes} tone="warn" />
        <ErrorList errors={a.errors} />
        {a.modelAnswers.length > 0 && (
          <div>
            <h4 className="mb-2 font-semibold">Model answers (Band 8–9 style)</h4>
            <div className="space-y-3">
              {a.modelAnswers.map((m, i) => (
                <div key={i} className="rounded-md bg-good-bg p-4 text-sm">
                  <p className="font-medium">{m.question}</p>
                  <p className="mt-1.5 text-ink/90">{m.answer}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
      <Card className="p-6">
        <h3 className="mb-3 text-lg font-semibold">Your transcript</h3>
        <div className="space-y-4">
          {a.transcript.map((t, i) => {
            const rec = recFor(t.part, t.question);
            return (
              <div key={i} className="text-sm">
                <p className="flex items-center gap-2 font-medium"><Badge tone="brand">Part {t.part}</Badge>{t.question}</p>
                <p className="mt-1 whitespace-pre-wrap rounded-lg bg-bg px-3 py-2 text-ink/90">{t.answer || <i className="text-muted">No answer recorded</i>}</p>
                <div className="mt-1 flex items-center gap-3 text-xs text-muted">
                  {t.durationSec ? <span>{t.durationSec}s</span> : null}
                  {t.metrics ? <span>{t.metrics.wpm} wpm · {t.metrics.pauses} pauses · {t.metrics.fillers} fillers</span> : null}
                  {rec && <audio controls preload="none" src={`/api/attempts/${attemptId}/recordings/${rec.file}`} className="h-8" />}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

void SKILL_COLOR;

/**
 * Turns a shared-text gap-fill group (notes, form, summary, table, flow-chart) into one sentence per wrong answer,
 * keeping only that answer's gap and replacing the other gaps with a blank line so the sentence still reads naturally.
 */
function gapsAsSentences(g: QuestionGroup, wrong: QuestionGroup["questions"]): QuestionGroup {
  const clean = (s: string) => s.replace(/^#\s+|^-\s+/, "").trim();
  const contextFor = (n: number): string => {
    const gap = `[[${n}]]`;
    let ctx = "";
    if (g.table) {
      const row = g.table.rows.find((r) => r.some((c) => c.includes(gap)));
      if (row) ctx = row.map((c, i) => (g.table!.headers[i] ? `${g.table!.headers[i]}: ${c}` : c)).join("  ·  ");
    } else if (g.type === "summary_completion") {
      const sentence = (g.content ?? "").split(/(?<=[.!?])\s+/).find((s) => s.includes(gap));
      ctx = sentence ?? "";
    } else {
      const lines = (g.content ?? "").split("\n");
      const i = lines.findIndex((l) => l.includes(gap));
      if (i >= 0) {
        // for notes/forms, include the nearest heading line for context
        const heading = g.type === "flow_chart_completion" ? "" : [...lines.slice(0, i)].reverse().find((l) => l.startsWith("# ")) ?? "";
        ctx = `${heading ? clean(heading) + " — " : ""}${clean(lines[i])}`;
      }
    }
    return (ctx || gap).replace(/\[\[(\d+)\]\]/g, (m, d) => (Number(d) === n ? m : "______"));
  };
  return {
    ...g,
    type: "sentence_completion",
    content: undefined,
    contentTitle: undefined,
    table: undefined,
    questions: wrong.map((q) => ({ ...q, text: contextFor(q.number) })),
  };
}
