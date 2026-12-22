"use client";
import { ArrowRight, CalendarDays, Check, ChevronRight, ClipboardCheck, Dumbbell, Flame, MessagesSquare, Target, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useApi, fmtDate } from "@/lib/client";
import type { Analytics } from "@/lib/analytics";
import type { Profile, Skill } from "@/lib/types";
import { SKILLS } from "@/lib/types";
import { bandLabel } from "@/lib/bands";
import { Badge, BandPill, Button, Card, Empty, ScorePill, Skeleton, SkillDot, SKILL_COLOR } from "@/components/ui";
import { ProfileForm } from "@/components/ProfileForm";
import { CountUp } from "@/components/CountUp";

interface AttemptRow {
  id: string;
  kind: string;
  title: string;
  createdAt: string;
  status: string;
  overallBand?: number | null;
  sections: { skill: Skill; status: string; band: number | null; raw?: number; total?: number }[];
}

export default function Dashboard() {
  const [now] = useState(() => Date.now());
  const data = useApi<{ analytics: Analytics; profile: Profile | null }>("/api/analytics");
  const attempts = useApi<{ attempts: AttemptRow[] }>("/api/attempts");

  if (data.loading)
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64" />
          <Skeleton className="h-64 lg:col-span-2" />
        </div>
        <div className="stagger grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  const profile = data.data?.profile;
  const a = data.data?.analytics;

  if (!profile)
    return (
      <div className="mx-auto max-w-2xl">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">Getting started</p>
        <h1 className="text-[26px] font-bold tracking-tight">Welcome to IELTS Mock</h1>
        <p className="mt-2 text-muted">
          Tell us about your goal. Your mock tests will be marked like the real IELTS, and the AI coach will build a plan around your target and your weak points.
        </p>
        <Card className="mt-6 p-6">
          <ProfileForm submitLabel="Start preparing" onSaved={() => void data.reload()} />
        </Card>
      </div>
    );
  if (!a) return null;

  const days = profile.examDate ? Math.ceil((new Date(profile.examDate).getTime() - now) / 86_400_000) : null;
  const rows = attempts.data?.attempts ?? [];
  const inProgress = rows.find((r) => r.status === "in_progress");
  const top = a.weaknesses[0];
  const gap = a.predictedOverall != null ? Math.max(0, profile.targetBand - a.predictedOverall) : null;

  const overallKnown = a.predictedOverall ?? a.estimatedOverall;
  const explain =
    a.predictedOverall == null
      ? a.estimatedOverall != null
        ? `Estimate: ${missingFull(a).join(" and ")} come${missingFull(a).length === 1 ? "s" : ""} from practice drills. A full test in ${missingFull(a).length === 1 ? "that skill" : "each"} gives a real prediction.`
        : `Still needed for a prediction: ${SKILLS.filter((s) => a.predicted[s] == null && !a.estimated[s]).map(cap).join(", ")}.`
      : gap === 0
        ? "You are at your target. Keep it consistent."
        : `${gap!.toFixed(1)} band${gap === 1 ? "" : "s"} to go to reach your target.`;

  return (
    <div className="stagger space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">Candidate dashboard</p>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight">Welcome back, {profile.name}</h1>
          <p className="mt-1 text-[15px] text-muted">
            IELTS {profile.module === "academic" ? "Academic" : "General Training"} · Target band {bandLabel(profile.targetBand)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {a.streakDays > 0 && <Badge tone="warn"><Flame className="flicker size-3.5" aria-hidden /> {a.streakDays}-day streak</Badge>}
          {days != null && days >= 0 && <Badge tone="brand"><CalendarDays className="size-3.5" aria-hidden /> {days} day{days === 1 ? "" : "s"} to your exam</Badge>}
        </div>
      </div>

      {inProgress && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warn/40 border-l-4 border-l-warn bg-warn-bg px-4 py-3">
          <p className="flex items-center gap-2.5 text-sm">
            <span className="relative flex size-2.5" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-warn opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-warn" />
            </span>
            <span><b>{inProgress.title}</b> is in progress.</span>
          </p>
          <Link href={`/exam/${inProgress.id}`}><Button size="sm">Resume test <ArrowRight className="size-4 transition-transform duration-200 group-hover/btn:translate-x-0.5" aria-hidden /></Button></Link>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
          <h2 className="flex items-center gap-2 font-semibold"><Target className="size-4 text-brand" aria-hidden /> Your predicted scores</h2>
          <p className="text-xs text-muted">Based on your recent results · The line on each bar is your target</p>
        </div>
        <div className="grid grid-cols-2 gap-px bg-line lg:grid-cols-[repeat(4,minmax(0,1fr))_1.15fr]">
          {SKILLS.map((s, i) => {
            const goal = profile.targetSkillBands?.[s] ?? profile.targetBand;
            const p = a.predicted[s];
            const est = a.estimated[s];
            const value = p ?? est?.band ?? null;
            const delay = 150 + i * 90;
            return (
              <div key={s} className="group/score flex flex-col bg-surface px-5 py-4 transition-colors duration-200 hover:bg-[#fafbfc]">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-[13px] font-semibold capitalize text-ink"><SkillDot skill={s} /> {s}</p>
                  {p == null && est && (
                    <span title="Estimate from practice drills, not a full test" className="rounded-[3px] bg-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">Estimate</span>
                  )}
                </div>
                <BigBand value={value} estimate={p == null && !!est} delay={delay} />
                <TargetBar value={value} target={goal} color={SKILL_COLOR[s]} delay={delay} />
                <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted">Target <b className="font-semibold text-ink">{bandLabel(goal)}</b></span>
                  <GapNote value={value} target={goal} />
                </div>
                <p className="mt-0.5 text-xs text-faint">{p != null ? `Latest test ${bandLabel(a.latest[s])}` : est ? `From ${est.questions} practice questions` : "No result yet"}</p>
              </div>
            );
          })}
          <div className="col-span-2 flex flex-col justify-between bg-brand px-5 py-4 text-white lg:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold">Overall band</p>
              {a.predictedOverall == null && a.estimatedOverall != null && (
                <span className="rounded-[3px] bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/85">Estimate</span>
              )}
            </div>
            <p className="pop mt-1 text-[44px] font-bold leading-none tracking-tight tabular-nums" style={{ animationDelay: "560ms" }}>
              {overallKnown != null ? <CountUp value={overallKnown} decimals={1} delay={560} /> : <span className="text-white/50">–</span>}
            </p>
            <div className="mt-3 space-y-0.5 text-xs text-white/80">
              <p>Target <b className="font-semibold text-white">{bandLabel(profile.targetBand)}</b>{overallKnown != null ? ` · CEFR ${cefr(overallKnown)}` : ""}</p>
              {overallKnown != null && (
                <p className="font-medium text-white">
                  {overallKnown >= profile.targetBand ? "At your target" : `${(profile.targetBand - overallKnown).toFixed(1)} to go`}
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-[#fafbfc] px-5 py-3">
          <p className={`text-sm ${a.predictedOverall != null && gap === 0 ? "font-medium text-good" : "text-muted"}`}>{explain}</p>
          <Link href={a.totals.fullMocks === 0 ? "/mock" : "/coach"}>
            <Button size="sm" className="sheen">{a.totals.fullMocks === 0 ? "Take a full mock test" : "See my study plan"} <ArrowRight className="size-4 transition-transform duration-200 group-hover/btn:translate-x-1" aria-hidden /></Button>
          </Link>
        </div>
      </Card>

      <div className="stagger grid gap-4 sm:grid-cols-3">
        {[
          { href: "/mock", title: "Full mock test", text: "All four skills, real timing, in the order of the real exam.", icon: ClipboardCheck },
          { href: "/practice", title: "Practise one question type", text: "Short drills on your weak question types, marked instantly.", icon: Dumbbell },
          { href: "/coach", title: "Ask the AI coach", text: "A weekly plan from your results, or any IELTS question.", icon: MessagesSquare },
        ].map(({ href, title, text, icon: Icon }) => (
          <Link key={href} href={href} className="lift group flex gap-3.5 rounded-md border border-line bg-surface p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brand-50 text-brand transition-[background-color,color,transform] duration-300 group-hover:-rotate-6 group-hover:bg-brand group-hover:text-white" aria-hidden>
              <Icon className="size-5" />
            </span>
            <span>
              <span className="flex items-center gap-1 font-semibold transition-colors group-hover:text-brand">
                {title} <ArrowRight className="size-3.5 -translate-x-1 opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100" aria-hidden />
              </span>
              <span className="mt-0.5 block text-sm text-muted">{text}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><TrendingUp className="size-4 text-brand" aria-hidden /> Focus on this next</h2>
          {a.weaknesses.length === 0 ? (
            <Empty title="No weak points found yet">Finish a mock test or a few practice drills and they will appear here.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {a.weaknesses.slice(0, 4).map((w) => (
                <li key={w.title} className="-mx-2 flex items-center gap-3 rounded-[4px] px-2 py-2.5 transition-colors hover:bg-bg">
                  <SkillDot skill={w.skill} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{w.title}</p>
                    <p className="text-xs text-muted">{w.detail}</p>
                  </div>
                  {w.link && <Link href={w.link}><Button size="sm" variant="secondary">Practise</Button></Link>}
                </li>
              ))}
            </ul>
          )}
          {top && a.strengths.length > 0 && <p className="mt-3 border-t border-line pt-3 text-xs text-muted">Strong: {a.strengths.slice(0, 2).join(" · ")}</p>}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recent tests</h2>
            <Link href="/progress" className="group flex items-center gap-0.5 text-sm font-medium text-brand">All results <ChevronRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden /></Link>
          </div>
          {rows.length === 0 ? (
            <Empty title="Nothing yet">Your tests will show up here.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {rows.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <Link href={r.status === "completed" ? `/results/${r.id}` : `/exam/${r.id}`} className="group -mx-2 flex items-center gap-3 rounded-[4px] px-2 py-2.5 transition-colors hover:bg-bg">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium transition-colors group-hover:text-brand">{r.title}</p>
                      <p className="text-xs text-muted">{fmtDate(r.createdAt)} · {KIND[r.kind] ?? r.kind}</p>
                    </div>
                    {r.status !== "completed" ? <Badge tone="warn">In progress</Badge> : r.kind === "full" ? <BandPill band={r.overallBand} size="sm" /> : <ScorePill band={r.sections[0]?.band} raw={r.sections[0]?.raw} total={r.sections[0]?.total} />}
                    <ChevronRight className="size-4 shrink-0 text-faint transition-[transform,color] duration-200 group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

const KIND: Record<string, string> = { full: "Full mock", section: "Section test", practice: "Practice" };

/** Approximate CEFR level for an IELTS band. */
function cefr(b: number) {
  return b >= 8.5 ? "C2" : b >= 7 ? "C1" : b >= 5.5 ? "B2" : b >= 4 ? "B1" : "below B1";
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const missingFull = (a: Analytics) => SKILLS.filter((s) => a.predicted[s] == null).map(cap);

/** The large band number in a score cell. Estimates are shown a shade lighter. */
function BigBand({ value, estimate, delay }: { value: number | null; estimate: boolean; delay: number }) {
  return (
    <p
      className={`pop mt-1.5 text-[34px] font-bold leading-none tracking-tight tabular-nums ${value == null ? "text-line-strong" : estimate ? "text-muted" : "text-ink"}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {value != null ? <CountUp value={value} decimals={1} delay={delay} /> : "–"}
    </p>
  );
}

/** A band bar out of 9 with a tick at the target band. */
function TargetBar({ value, target, color, delay }: { value: number | null; target: number; color: string; delay: number }) {
  const pct = value != null ? Math.max(0, Math.min(100, (value / 9) * 100)) : 0;
  const tick = Math.max(0, Math.min(100, (target / 9) * 100));
  return (
    <div className="relative mt-4" role="img" aria-label={`${value != null ? bandLabel(value) : "No score"} out of 9, target ${bandLabel(target)}`}>
      <div className="h-2 overflow-hidden rounded-full bg-[#eceff3]">
        <div className="bar-grow h-full rounded-full" style={{ width: `${pct}%`, background: color, animationDelay: `${delay}ms` }} />
      </div>
      <span className="absolute -top-1 h-4 w-[2px] -translate-x-1/2 rounded-full bg-ink/70" style={{ left: `${tick}%` }} aria-hidden />
    </div>
  );
}

function GapNote({ value, target }: { value: number | null; target: number }) {
  if (value == null) return null;
  const gap = target - value;
  if (gap <= 0) return <span className="flex items-center gap-1 font-semibold text-good"><Check className="size-3.5" aria-hidden /> On target</span>;
  return <span className="font-semibold text-warn">{gap.toFixed(1)} to go</span>;
}
