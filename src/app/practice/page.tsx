"use client";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError, runJob, useApi, useProfile, type TestSummary } from "@/lib/client";
import type { Analytics } from "@/lib/analytics";
import type { Attempt, Skill } from "@/lib/types";
import { LISTENING_QTYPES, QTYPE_LABEL, READING_QTYPES, SKILLS } from "@/lib/types";
import { Badge, Button, Card, ErrorBox, PageHeader, SkillDot, Spinner, Tabs } from "@/components/ui";

interface Focus {
  key: string;
  label: string;
  hint: string;
}

const HINT: Record<string, string> = {
  tfng: "Facts: does the passage agree, contradict or say nothing?",
  ynng: "Writer's opinions: yes, no or not given.",
  matching_headings: "Match each paragraph to its main idea.",
  matching_information: "Find which paragraph contains specific information.",
  matching_features: "Match statements to people, places or categories.",
  matching_sentence_endings: "Complete sentences with the right ending.",
  sentence_completion: "Fill gaps within the word limit.",
  summary_completion: "Complete a summary from the text or a word bank.",
  note_completion: "Fill in notes under headings.",
  table_completion: "Fill in a table.",
  flow_chart_completion: "Complete the steps in a process.",
  form_completion: "Fill in a form: names, numbers, dates.",
  mcq: "Choose the correct option, A–D.",
  mcq_multi: "Choose TWO or THREE correct letters.",
  short_answer: "Answer questions with words from the text.",
  map_labelling: "Follow directions to label a map.",
};

const FOCUS: Record<Skill, Focus[]> = {
  reading: READING_QTYPES.map((t) => ({ key: t, label: QTYPE_LABEL[t], hint: HINT[t] ?? "" })),
  listening: LISTENING_QTYPES.map((t) => ({ key: t, label: QTYPE_LABEL[t], hint: HINT[t] ?? "" })),
  writing: [
    { key: "task1", label: "Task 1", hint: "Describe a graph / chart / process / map (Academic) or write a letter (General)." },
    { key: "task2", label: "Task 2", hint: "A 250-word essay: opinion, discussion, problem–solution…" },
  ],
  speaking: [
    { key: "part1", label: "Part 1 — Interview", hint: "Everyday questions about you." },
    { key: "part2", label: "Part 2 — Long turn", hint: "Talk about a topic card for 1–2 minutes." },
    { key: "part3", label: "Part 3 — Discussion", hint: "Abstract questions: opinions, comparisons, predictions." },
  ],
};

const LEVELS = ["band 5–5.5", "band 6–6.5", "band 7–7.5", "band 8+"];

export default function PracticePage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Practice />
    </Suspense>
  );
}

function Practice() {
  const router = useRouter();
  const sp = useSearchParams();
  const profile = useProfile();
  const analytics = useApi<{ analytics: Analytics }>("/api/analytics");
  const drills = useApi<{ tests: TestSummary[] }>("/api/tests?purpose=practice");
  const [skill, setSkill] = useState<Skill>((sp.get("skill") as Skill) || "reading");
  const [focus, setFocus] = useState<string>(sp.get("focus") || "");
  const [level, setLevel] = useState(LEVELS[1]);
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (!FOCUS[skill].some((f) => f.key === focus)) setFocus(FOCUS[skill][0].key);
  }, [skill, focus]);

  const mod = profile.data?.profile?.module ?? "academic";
  const weak = analytics.data?.analytics.weaknesses.filter((w) => w.link).slice(0, 3) ?? [];

  async function begin(testId: string, s: Skill) {
    const { attempt } = await api<{ attempt: Attempt }>("/api/attempts", { method: "POST", json: { kind: "practice", module: mod, sections: [{ skill: s, testId }] } });
    router.push(`/exam/${attempt.id}`);
  }

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      setStatus("Writing your drill with AI…");
      const job = await runJob("/api/tests", { kind: "practice", skill, module: mod, focus, difficulty: level, topic: topic || undefined }, setStatus);
      await begin(job.result!.testId as string, skill);
    } catch (e) {
      setError(e as ApiError);
      setBusy(false);
    }
  }

  const mine = (drills.data?.tests ?? []).filter((t) => t.skill === skill && t.focus === focus);

  return (
    <div>
      <PageHeader eyebrow="Skills practice" title="Practice" subtitle="Targeted drills on one question type or task at a time — untimed, with instant marking and explanations. Every drill is freshly written by AI at the difficulty you choose." />
      {error && <div className="mb-4"><ErrorBox error={error.message} details={error.details} /></div>}

      {weak.length > 0 && (
        <Card className="mb-6 border-brand/30 bg-brand-50/60 p-5">
          <p className="mb-3 flex items-center gap-2 font-semibold">Recommended for you</p>
          <div className="stagger grid gap-2 md:grid-cols-3">
            {weak.map((w) => (
              <button
                key={w.title}
                onClick={() => {
                  const u = new URL(w.link!, location.origin);
                  setSkill(u.searchParams.get("skill") as Skill);
                  setFocus(u.searchParams.get("focus") ?? "");
                }}
                className="lift rounded-md border border-transparent bg-surface p-3 text-left text-sm shadow-sm"
              >
                <span className="flex items-center gap-2 font-medium"><SkillDot skill={w.skill} /> {w.title}</span>
                <span className="mt-1 block text-xs text-muted">{w.detail}</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      <Tabs className="mb-5" label="Skill" value={skill} onChange={setSkill} items={SKILLS.map((s) => ({ value: s, label: <><SkillDot skill={s} /> {s}</> }))} />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div key={skill} className="stagger grid content-start gap-2 sm:grid-cols-2">
          {FOCUS[skill].map((f) => (
            <button key={f.key} onClick={() => setFocus(f.key)} aria-pressed={focus === f.key} className={`lift relative rounded-md border p-4 pr-10 text-left ${focus === f.key ? "border-brand bg-brand-50 shadow-[inset_3px_0_0_var(--color-brand)]" : "border-line bg-surface"}`}>
              <p className="font-medium">{f.label}</p>
              <p className="mt-0.5 text-xs text-muted">{f.hint}</p>
              {focus === f.key && <CheckCircle2 className="pop absolute right-3 top-3 size-5 text-brand" aria-hidden />}
            </button>
          ))}
        </div>

        <Card className="h-fit p-5 lg:sticky lg:top-6">
          <h2 className="font-semibold">{FOCUS[skill].find((f) => f.key === focus)?.label}</h2>
          <label className="mt-4 block text-sm font-medium" htmlFor="level">Difficulty</label>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5" id="level" role="radiogroup">
            {LEVELS.map((l) => (
              <button key={l} role="radio" aria-checked={level === l} onClick={() => setLevel(l)} className={`rounded-[5px] border px-2 py-1.5 text-sm transition-[background-color,border-color,color,transform] duration-200 active:scale-95 ${level === l ? "border-brand bg-brand text-white" : "border-line-strong hover:border-brand/60 hover:bg-brand-50/60"}`}>{l}</button>
            ))}
          </div>
          <label className="mt-4 block text-sm font-medium" htmlFor="topic">Topic <span className="font-normal text-muted">(optional)</span></label>
          <input id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. renewable energy, marine biology" className="mt-1.5 w-full rounded-[5px] border border-line-strong px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20" />
          <Button className="sheen mt-5 w-full" size="lg" loading={busy} onClick={() => void generate()}>
            Start new drill <ArrowRight className="size-4 transition-transform duration-200 group-hover/btn:translate-x-1" aria-hidden />
          </Button>
          {busy && <p className="mt-3 text-xs text-muted">{status} A drill takes about 30–90 seconds to write.</p>}
          {mine.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Redo a previous drill</p>
              <ul className="space-y-1.5">
                {mine.slice(0, 5).map((t) => (
                  <li key={t.id} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm" title={t.title}>{t.title}</span>
                    <Badge>{t.difficulty ?? "mixed"}</Badge>
                    <Button size="sm" variant="secondary" onClick={() => void begin(t.id, t.skill)}>Redo</Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
