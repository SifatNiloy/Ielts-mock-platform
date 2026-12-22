"use client";
import { Table2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { api, fmtDate, useApi } from "@/lib/client";
import { criterionLabel, type Analytics } from "@/lib/analytics";
import { bandLabel } from "@/lib/bands";
import type { Profile, Skill } from "@/lib/types";
import { SKILLS } from "@/lib/types";
import { Badge, Button, Card, Empty, PageHeader, ScorePill, SKILL_COLOR, Skeleton } from "@/components/ui";
import { CountUp } from "@/components/CountUp";

const TEXT2 = "#666666";
const GRID = "#e8eaf0";
const BLUE = "#257de0";

interface AttemptRow {
  id: string;
  kind: string;
  title: string;
  createdAt: string;
  status: string;
  overallBand?: number | null;
  sections: { skill: Skill; status: string; band: number | null; raw?: number; total?: number }[];
}

function ChartCard({ title, subtitle, children, table }: { title: string; subtitle?: string; children: React.ReactNode; table?: React.ReactNode }) {
  const [view, setView] = useState(false);
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
        {table && (
          <Button variant="ghost" size="sm" aria-pressed={view} onClick={() => setView(!view)}>
            <Table2 className="size-4" aria-hidden /> {view ? "Chart" : "Table"}
          </Button>
        )}
      </div>
      {view ? table : children}
    </Card>
  );
}

function SimpleTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>{head.map((h) => <th key={h} className="border-b border-line px-2 py-1.5 text-left font-medium text-muted">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-line/60 px-2 py-1.5 tabular-nums">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ProgressPage() {
  const data = useApi<{ analytics: Analytics; profile: Profile | null }>("/api/analytics");
  const attempts = useApi<{ attempts: AttemptRow[] }>("/api/attempts");

  const a = data.data?.analytics;
  const target = data.data?.profile?.targetBand ?? 7;

  const lineRows = useMemo(() => (a?.history ?? []).map((h, i) => ({ i: i + 1, date: fmtDate(h.date), [h.skill]: h.band })), [a]);
  const typeRows = useMemo(() => (a?.byType ?? []).map((t) => ({ name: `${t.label}`, skill: t.skill, accuracy: t.accuracy, n: t.total })).slice(0, 12), [a]);

  if (data.loading)
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-12 w-60" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
        <Skeleton className="h-80" />
      </div>
    );
  if (!a) return null;

  const empty = a.history.length === 0 && a.byType.length === 0;
  const crit = [
    ...Object.entries(a.writingCriteria ?? {}).map(([k, v]) => ({ name: `Writing · ${criterionLabel(k)}`, band: v })),
    ...Object.entries(a.speakingCriteria ?? {}).map(([k, v]) => ({ name: `Speaking · ${criterionLabel(k)}`, band: v })),
  ];

  return (
    <div className="stagger space-y-6">
      <PageHeader eyebrow="Your results" title="Progress" subtitle="Every test and drill you finish is tracked here, so you can see exactly where your band is rising and where marks are still being lost." />

      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Full mocks", a.totals.fullMocks],
          ["Section tests", a.totals.sectionTests],
          ["Practice drills", a.totals.practice],
          ["Questions answered", a.totals.questions],
        ].map(([l, v]) => (
          <Card key={l} className="p-4">
            <p className="text-sm text-muted">{l}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums"><CountUp value={Number(v)} /></p>
          </Card>
        ))}
      </div>

      {empty ? (
        <Empty title="No results yet">
          <Link href="/mock" className="text-brand underline">Take a mock test</Link> to see your band trends and weak points.
        </Empty>
      ) : (
        <>
          <ChartCard
            title="Band score over time"
            subtitle={`Full mocks and section tests; practice drills for Reading/Listening are excluded as too short. Dashed line = your target (${bandLabel(target)}).`}
            table={<SimpleTable head={["#", "Date", "Skill", "Band"]} rows={a.history.map((h, i) => [i + 1, fmtDate(h.date), h.skill, bandLabel(h.band)])} />}
          >
            <div className="h-72" role="img" aria-label="Line chart of band scores per skill over time">
              <ResponsiveContainer>
                <LineChart data={lineRows} margin={{ top: 8, right: 16, bottom: 4, left: -8 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="i" tick={{ fontSize: 12, fill: TEXT2 }} tickLine={false} axisLine={{ stroke: GRID }} label={{ value: "Result #", position: "insideBottomRight", offset: -2, fontSize: 11, fill: TEXT2 }} />
                  <YAxis domain={[3, 9]} ticks={[3, 4, 5, 6, 7, 8, 9]} tick={{ fontSize: 12, fill: TEXT2 }} tickLine={false} axisLine={false} />
                  <ReferenceLine y={target} stroke="#191919" strokeDasharray="4 4" strokeWidth={1} label={{ value: `Target ${bandLabel(target)}`, position: "insideTopRight", fontSize: 11, fill: "#191919" }} />
                  <Tooltip
                    cursor={{ stroke: "#9c9c9c", strokeDasharray: "3 3" }}
                    formatter={(v, name) => [bandLabel(Number(v)), String(name)]}
                    labelFormatter={(_, p) => (p?.[0]?.payload?.date as string) ?? ""}
                    contentStyle={{ borderRadius: 4, border: "1px solid #e3e6ee", fontSize: 13 }}
                  />
                  <Legend verticalAlign="top" height={30} iconType="plainline" formatter={(v) => <span style={{ color: "#191919", fontSize: 13, textTransform: "capitalize" }}>{v}</span>} />
                  {SKILLS.map((s) => (
                    <Line key={s} dataKey={s} name={s} stroke={SKILL_COLOR[s]} strokeWidth={2} connectNulls dot={{ r: 4, fill: SKILL_COLOR[s], stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 6, stroke: "#fff", strokeWidth: 2 }} animationDuration={1100} animationEasing="ease-out" />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <div className="stagger grid gap-6 lg:grid-cols-2">
            <ChartCard
              title="Accuracy by question type"
              subtitle="Lowest first — start with the top of this list."
              table={<SimpleTable head={["Question type", "Skill", "Correct", "Accuracy"]} rows={a.byType.map((t) => [t.label, t.skill, `${t.correct}/${t.total}`, `${t.accuracy}%`])} />}
            >
              {typeRows.length === 0 ? (
                <Empty title="No Listening / Reading answers yet" />
              ) : (
                <div style={{ height: Math.max(180, typeRows.length * 34 + 30) }} role="img" aria-label="Bar chart of accuracy per question type">
                  <ResponsiveContainer>
                    <BarChart data={typeRows} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 0 }} barCategoryGap={6}>
                      <CartesianGrid stroke={GRID} horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: TEXT2 }} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12, fill: "#191919" }} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: "#f5f6fa" }} formatter={(v, _n, p) => [`${v}% (${p.payload.n} questions)`, p.payload.skill]} contentStyle={{ borderRadius: 4, border: "1px solid #e3e6ee", fontSize: 13 }} />
                      <Bar dataKey="accuracy" fill={BLUE} radius={[0, 4, 4, 0]} barSize={16} animationDuration={900} animationEasing="ease-out">
                        <LabelList dataKey="accuracy" position="right" formatter={(v: unknown) => `${v}%`} style={{ fontSize: 12, fill: "#191919" }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>

            <ChartCard
              title="Writing & Speaking criteria"
              subtitle={`Average of your last 5 assessments. Dashed line = target ${bandLabel(target)}.`}
              table={<SimpleTable head={["Criterion", "Band"]} rows={crit.map((c) => [c.name, c.band])} />}
            >
              {crit.length === 0 ? (
                <Empty title="No Writing / Speaking assessments yet" />
              ) : (
                <div style={{ height: Math.max(180, crit.length * 34 + 30) }} role="img" aria-label="Bar chart of band per marking criterion">
                  <ResponsiveContainer>
                    <BarChart data={crit} layout="vertical" margin={{ top: 0, right: 40, bottom: 0, left: 0 }} barCategoryGap={6}>
                      <CartesianGrid stroke={GRID} horizontal={false} />
                      <XAxis type="number" domain={[0, 9]} ticks={[0, 3, 5, 7, 9]} tick={{ fontSize: 11, fill: TEXT2 }} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="name" width={200} tick={{ fontSize: 12, fill: "#191919" }} tickLine={false} axisLine={false} />
                      <ReferenceLine x={target} stroke="#191919" strokeDasharray="4 4" />
                      <Tooltip cursor={{ fill: "#f5f6fa" }} formatter={(v) => [bandLabel(Number(v)), "Band"]} contentStyle={{ borderRadius: 4, border: "1px solid #e3e6ee", fontSize: 13 }} />
                      <Bar dataKey="band" fill={BLUE} radius={[0, 4, 4, 0]} barSize={16} animationDuration={900} animationEasing="ease-out">
                        <LabelList dataKey="band" position="right" style={{ fontSize: 12, fill: "#191919" }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>
          </div>

          {a.errorCategories.length > 0 && (
            <Card className="p-5">
              <h2 className="font-semibold">Most frequent language errors</h2>
              <p className="mb-3 text-sm text-muted">Counted from AI examiner feedback on your writing and speaking.</p>
              <div className="flex flex-wrap gap-2">
                {a.errorCategories.slice(0, 10).map((e) => (
                  <Badge key={e.category} tone="neutral" className="px-3 py-1 text-sm">{e.category} · {e.count}</Badge>
                ))}
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h2 className="mb-3 font-semibold">Weak points detected</h2>
            {a.weaknesses.length === 0 ? <p className="text-sm text-muted">None yet — keep practising.</p> : (
              <ul className="space-y-2">
                {a.weaknesses.map((w) => (
                  <li key={w.title} className="glow flex items-center gap-3 rounded-md border border-line p-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{w.title}</p>
                      <p className="text-xs text-muted">{w.detail}</p>
                    </div>
                    {w.link && <Link href={w.link}><Button size="sm" variant="secondary">Practise</Button></Link>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      <Card className="p-5">
        <h2 className="mb-3 font-semibold">History</h2>
        {(attempts.data?.attempts ?? []).length === 0 ? <p className="text-sm text-muted">No attempts yet.</p> : (
          <ul className="divide-y divide-line">
            {attempts.data!.attempts.map((r) => (
              <li key={r.id} className="-mx-2 flex flex-wrap items-center gap-3 rounded-[4px] px-2 py-2.5 transition-colors hover:bg-bg">
                <div className="min-w-0 flex-1">
                  <Link href={r.status === "completed" ? `/results/${r.id}` : `/exam/${r.id}`} className="block truncate text-sm font-medium transition-colors hover:text-brand">{r.title}</Link>
                  <p className="text-xs text-muted">{fmtDate(r.createdAt)} · {r.kind}{r.status !== "completed" ? " · in progress" : ""}</p>
                </div>
                <div className="flex gap-1.5">
                  {r.sections.map((s, i) => (
                    <span key={i} title={s.skill} className="inline-flex items-center gap-1 text-xs capitalize text-muted">
                      {s.skill.slice(0, 1).toUpperCase()} <ScorePill band={s.band} raw={s.raw} total={s.total} />
                    </span>
                  ))}
                </div>
                <Button variant="ghost" size="sm" aria-label="Delete attempt" onClick={async () => { if (confirm("Delete this attempt and its recordings?")) { await api(`/api/attempts/${r.id}`, { method: "DELETE" }); await attempts.reload(); await data.reload(); } }}>
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
