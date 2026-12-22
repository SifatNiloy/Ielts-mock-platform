"use client";
import { ArrowRight, CalendarDays, Flame, Target, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useApi, fmtDate } from "@/lib/client";
import type { Analytics } from "@/lib/analytics";
import type { Profile, Skill } from "@/lib/types";
import { SKILLS } from "@/lib/types";
import { bandLabel } from "@/lib/bands";
import { Badge, BandPill, Button, Card, Empty, ScorePill, Skeleton, SkillDot, ProgressBar, SKILL_COLOR } from "@/components/ui";
import { ProfileForm } from "@/components/ProfileForm";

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
        <h1 className="text-3xl font-semibold tracking-tight">Welcome 👋</h1>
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Hi {profile.name} 👋</h1>
          <p className="text-muted">
            Target Band {bandLabel(profile.targetBand)} · IELTS {profile.module === "academic" ? "Academic" : "General Training"}
            {profile.destination ? ` · ${profile.destination}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {a.streakDays > 0 && <Badge tone="warn"><Flame className="size-3.5" aria-hidden /> {a.streakDays}-day streak</Badge>}
          {days != null && days >= 0 && <Badge tone="brand"><CalendarDays className="size-3.5" aria-hidden /> {days} day{days === 1 ? "" : "s"} to exam</Badge>}
        </div>
      </div>

      {inProgress && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-warn/30 bg-warn-bg p-4">
          <p className="text-sm"><b>{inProgress.title}</b> is in progress.</p>
          <Link href={`/exam/${inProgress.id}`}><Button size="sm">Resume</Button></Link>
        </Card>
      )}

      <div className="stagger grid gap-4 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-1">
          <p className="flex items-center gap-2 text-sm text-muted"><Target className="size-4" aria-hidden /> Predicted overall band</p>
          <div className="mt-3 flex items-end gap-3">
            {a.predictedOverall == null && a.estimatedOverall != null ? <EstimatePill band={a.estimatedOverall} size="xl" /> : <BandPill band={a.predictedOverall} size="xl" />}
            <p className="pb-1 text-sm text-muted">of target <b className="text-ink">{bandLabel(profile.targetBand)}</b></p>
          </div>
          {a.predictedOverall == null ? (
            <p className="mt-3 text-sm text-muted">
              {a.estimatedOverall != null
                ? `Estimate: ${missingFull(a).join(" and ")} come${missingFull(a).length === 1 ? "s" : ""} from practice drills. A full test in ${missingFull(a).length === 1 ? "that skill" : "each"} gives a real prediction.`
                : `Still needed for a prediction: ${SKILLS.filter((s) => a.predicted[s] == null && !a.estimated[s]).map(cap).join(", ")}.`}
            </p>
          ) : gap === 0 ? (
            <p className="mt-3 text-sm font-medium text-good">You are at your target. Keep it consistent.</p>
          ) : (
            <p className="mt-3 text-sm text-muted">{gap!.toFixed(1)} band{gap === 1 ? "" : "s"} to go.</p>
          )}
          <Link href={a.totals.fullMocks === 0 ? "/mock" : "/coach"}>
            <Button className="mt-4 w-full">{a.totals.fullMocks === 0 ? "Take a diagnostic mock test" : "See my study plan"} <ArrowRight className="size-4" aria-hidden /></Button>
          </Link>
        </Card>

        <div className="stagger grid gap-4 sm:grid-cols-2 lg:col-span-2">
          {SKILLS.map((s) => {
            const goal = profile.targetSkillBands?.[s] ?? profile.targetBand;
            const p = a.predicted[s];
            const est = a.estimated[s];
            return (
              <Card key={s} className="p-5">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-2 font-medium capitalize"><SkillDot skill={s} /> {s}</p>
                  {p == null && est ? <EstimatePill band={est.band} size="md" /> : <BandPill band={p} size="md" />}
                </div>
                <div className="mt-3">
                  <ProgressBar value={p ?? est?.band ?? 0} max={9} color={SKILL_COLOR[s]} />
                  <p className="mt-1.5 flex justify-between text-xs text-muted">
                    <span>{p != null ? `Latest ${bandLabel(a.latest[s])}` : est ? `Estimate from ${est.questions} practice questions` : "No result yet"}</span>
                    <span>Target {bandLabel(goal)}</span>
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <div className="stagger grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><TrendingUp className="size-4 text-brand" aria-hidden /> Focus on this next</h2>
          {a.weaknesses.length === 0 ? (
            <Empty title="No weak points detected yet">Finish a mock test or a few practice drills and they will appear here.</Empty>
          ) : (
            <ul className="stagger space-y-2">
              {a.weaknesses.slice(0, 4).map((w) => (
                <li key={w.title} className="flex items-center gap-3 rounded-xl border border-line p-3">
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
          {top && a.strengths.length > 0 && <p className="mt-3 text-xs text-muted">Strong: {a.strengths.slice(0, 2).join(" · ")}</p>}
        </Card>

        <Card className="p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Recent activity</h2>
            <Link href="/progress" className="text-sm text-brand hover:underline">All progress</Link>
          </div>
          {rows.length === 0 ? (
            <Empty title="Nothing yet">Your tests will show up here.</Empty>
          ) : (
            <ul className="stagger space-y-2">
              {rows.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <Link href={r.status === "completed" ? `/results/${r.id}` : `/exam/${r.id}`} className="lift flex items-center gap-3 rounded-xl border border-line bg-surface p-3 hover:bg-bg">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.title}</p>
                      <p className="text-xs text-muted">{fmtDate(r.createdAt)} · {r.kind}</p>
                    </div>
                    {r.status !== "completed" ? <Badge tone="warn">In progress</Badge> : r.kind === "full" ? <BandPill band={r.overallBand} size="sm" /> : <ScorePill band={r.sections[0]?.band} raw={r.sections[0]?.raw} total={r.sections[0]?.total} />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-ink p-6 text-white">
        <div>
          <p className="flex items-center gap-2 font-semibold">AI Coach</p>
          <p className="mt-1 max-w-xl text-sm text-white/75">Get a personalised weekly plan based on your results, or ask anything: “How do I spot NOT GIVEN?”, “Review my introduction”, “What band is this vocabulary?”.</p>
        </div>
        <Link href="/coach"><Button variant="secondary">Open coach</Button></Link>
      </div>
    </div>
  );
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const missingFull = (a: Analytics) => SKILLS.filter((s) => a.predicted[s] == null).map(cap);

/** An estimated band: dashed outline and "≈" so it is never mistaken for a real test result. */
function EstimatePill({ band, size }: { band: number; size: "md" | "xl" }) {
  return (
    <span
      title="Estimate from practice drills, not a full test"
      className={`pop inline-flex items-center justify-center rounded-xl border-2 border-dashed border-line-strong font-semibold tabular-nums text-ink ${size === "xl" ? "min-w-20 px-4 py-2 text-4xl" : "min-w-11 px-2.5 py-0.5 text-base"}`}
    >
      <span className="mr-0.5 text-[0.6em] text-muted">≈</span>
      {bandLabel(band)}
    </span>
  );
}
