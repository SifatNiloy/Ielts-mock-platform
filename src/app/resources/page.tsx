"use client";
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { BAND_TABLE, FORMAT, RESOURCE_GROUPS, STRATEGIES } from "@/data/resources";
import { Badge, Card, PageHeader, SkillDot } from "@/components/ui";
import type { Skill } from "@/lib/types";

const TONE = { Official: "brand", Free: "good", Community: "neutral", Paid: "warn" } as const;

export default function ResourcesPage() {
  const [skill, setSkill] = useState<string>("All");
  return (
    <div className="space-y-10">
      <PageHeader title="Resources & strategy guides" subtitle="Everything worth knowing about the exam — the real format, scoring, step-by-step strategies for every question type, and the best places to study outside this app." />

      <section aria-labelledby="fmt">
        <h2 id="fmt" className="mb-3 text-lg font-semibold">The exam at a glance</h2>
        <div className="stagger grid gap-3 md:grid-cols-2">
          {FORMAT.map((f) => (
            <Card key={f.skill} className="p-4">
              <p className="flex items-center justify-between font-medium">
                <span className="flex items-center gap-2"><SkillDot skill={f.skill.toLowerCase() as Skill} /> {f.skill}</span>
                <Badge>{f.time}</Badge>
              </p>
              <p className="mt-1.5 text-sm text-muted">{f.detail}</p>
            </Card>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">Total: 2 hours 45 minutes. Scores are reported as bands from 0 to 9 in half-band steps; your overall band is the average of the four skills, rounded to the nearest half band. Always check your university&apos;s required overall and minimum-per-skill scores.</p>
      </section>

      <section aria-labelledby="bands">
        <h2 id="bands" className="mb-3 text-lg font-semibold">Raw score → band (out of 40)</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {[["Listening", BAND_TABLE.listening], ["Academic Reading", BAND_TABLE.readingAcademic]].map(([name, rows]) => (
            <Card key={name as string} className="overflow-hidden">
              <table className="w-full text-sm">
                <caption className="bg-bg px-4 py-2 text-left font-medium">{name as string}</caption>
                <thead><tr><th className="px-4 py-1.5 text-left text-muted">Correct</th><th className="px-4 py-1.5 text-left text-muted">Band</th></tr></thead>
                <tbody>
                  {(rows as readonly (readonly [string, number])[]).map(([r, b]) => (
                    <tr key={r} className="border-t border-line"><td className="px-4 py-1.5 tabular-nums">{r}</td><td className="px-4 py-1.5 font-medium tabular-nums">{b.toFixed(1)}</td></tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">These are the standard published reference tables. Exact cut-offs vary slightly between test versions, so treat them as accurate to about half a band.</p>
      </section>

      <section aria-labelledby="strat">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="strat" className="text-lg font-semibold">Strategy guides</h2>
          <div className="flex gap-1">
            {["All", "Listening", "Reading", "Writing", "Speaking"].map((s) => (
              <button key={s} onClick={() => setSkill(s)} aria-pressed={skill === s} className={`rounded-lg px-3 py-1 text-sm ${skill === s ? "bg-brand text-white" : "bg-surface text-muted ring-1 ring-line hover:text-ink"}`}>{s}</button>
            ))}
          </div>
        </div>
        <div key={skill} className="stagger grid gap-3 md:grid-cols-2">
          {STRATEGIES.filter((s) => skill === "All" || s.skill === skill).map((s) => (
            <Card key={s.title} className="p-5">
              <p className="mb-2 flex items-center gap-2 font-semibold"><SkillDot skill={s.skill.toLowerCase() as Skill} /> {s.title}</p>
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink/90">{s.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </Card>
          ))}
        </div>
      </section>

      {RESOURCE_GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className="text-lg font-semibold">{g.title}</h2>
          <p className="mb-3 text-sm text-muted">{g.blurb}</p>
          <div className="stagger grid gap-3 md:grid-cols-2">
            {g.items.map((r) => (
              <a key={r.url} href={r.url} target="_blank" rel="noreferrer noopener" className="group block">
                <Card className="lift h-full p-4 group-hover:border-brand">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium group-hover:text-brand">{r.title}</p>
                    <ExternalLink className="mt-1 size-4 shrink-0 text-faint" aria-label="Opens in a new tab" />
                  </div>
                  <p className="mt-1 text-sm text-muted">{r.desc}</p>
                  <div className="mt-2"><Badge tone={TONE[r.tag]}>{r.tag}</Badge></div>
                </Card>
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
