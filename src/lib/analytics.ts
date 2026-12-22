import type { Attempt, Profile, QType, Skill } from "./types";
import { QTYPE_LABEL, SKILLS } from "./types";
import { indicativeBand, overallBand } from "./bands";

export interface Weakness {
  title: string;
  detail: string;
  skill: Skill;
  severity: number; // 0-100, higher = more urgent
  link?: string;
}

export interface Analytics {
  totals: { attempts: number; fullMocks: number; sectionTests: number; practice: number; questions: number; minutes: number };
  latest: Record<Skill, number | null>;
  predicted: Record<Skill, number | null>;
  predictedOverall: number | null;
  /** Listening/Reading only, when there is no full-test band yet: practice accuracy scaled to 40 questions. */
  estimated: Record<Skill, { band: number; questions: number } | null>;
  /** Overall from full-test bands where available, practice estimates elsewhere. Null when a skill has neither. */
  estimatedOverall: number | null;
  history: { date: string; skill: Skill; band: number; attemptId: string; kind: Attempt["kind"] }[];
  overallHistory: { date: string; band: number; attemptId: string }[];
  byType: { skill: Skill; type: QType; label: string; correct: number; total: number; accuracy: number }[];
  writingCriteria: Record<string, number> | null;
  speakingCriteria: Record<string, number> | null;
  errorCategories: { category: string; count: number }[];
  weaknesses: Weakness[];
  strengths: string[];
  streakDays: number;
  activeDays: string[];
  lastActive: string | null;
}

const CRIT_LABEL: Record<string, string> = {
  taskResponse: "Task Achievement / Response",
  coherenceCohesion: "Coherence & Cohesion",
  lexicalResource: "Lexical Resource",
  grammaticalRange: "Grammatical Range & Accuracy",
  fluencyCoherence: "Fluency & Coherence",
  pronunciation: "Pronunciation",
};
export const criterionLabel = (k: string) => CRIT_LABEL[k] ?? k;

function avg(ns: number[]) {
  return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : null;
}
function halfRound(n: number | null) {
  return n == null ? null : Math.round(n * 2) / 2;
}

export function computeAnalytics(attempts: Attempt[], profile: Profile | null): Analytics {
  const sorted = [...attempts].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const history: Analytics["history"] = [];
  const overallHistory: Analytics["overallHistory"] = [];
  const typeAgg = new Map<string, { skill: Skill; type: QType; correct: number; total: number }>();
  const wCrit: Record<string, number[]> = {};
  const sCrit: Record<string, number[]> = {};
  const errCat = new Map<string, number>();
  const days = new Set<string>();
  const objective: Record<Skill, boolean[]> = { listening: [], reading: [], writing: [], speaking: [] };
  let questions = 0;
  let seconds = 0;

  for (const a of sorted) {
    for (const s of a.sections) {
      if (s.status !== "completed" || !s.result) continue;
      const date = s.completedAt ?? a.createdAt;
      days.add(date.slice(0, 10));
      seconds += s.timeSpentSec ?? 0;
      const r = s.result;
      // Bands: drills of reading/listening are too short to give a reliable band
      const reliable = a.kind !== "practice" || s.skill === "writing" || s.skill === "speaking";
      if (r.band != null && reliable) history.push({ date, skill: s.skill, band: r.band, attemptId: a.id, kind: a.kind });
      for (const it of r.items ?? []) {
        questions++;
        const k = `${s.skill}:${it.type}`;
        const cur = typeAgg.get(k) ?? { skill: s.skill, type: it.type, correct: 0, total: 0 };
        cur.total++;
        if (it.correct) cur.correct++;
        objective[s.skill].push(!!it.correct);
        typeAgg.set(k, cur);
      }
      for (const t of r.writing?.tasks ?? []) {
        if (!t.wordCount) continue;
        for (const [k, v] of Object.entries(t.criteria)) (wCrit[k] ??= []).push(v.band);
        for (const e of t.errors) errCat.set(`writing · ${e.category}`, (errCat.get(`writing · ${e.category}`) ?? 0) + 1);
      }
      if (r.speaking && r.speaking.band > 0) {
        for (const [k, v] of Object.entries(r.speaking.criteria)) (sCrit[k] ??= []).push(v.band);
        for (const e of r.speaking.errors) errCat.set(`speaking · ${e.category}`, (errCat.get(`speaking · ${e.category}`) ?? 0) + 1);
      }
    }
    if (a.kind === "full" && a.overallBand != null) overallHistory.push({ date: a.completedAt ?? a.createdAt, band: a.overallBand, attemptId: a.id });
  }

  const latest = Object.fromEntries(SKILLS.map((sk) => [sk, [...history].reverse().find((h) => h.skill === sk)?.band ?? null])) as Record<Skill, number | null>;

  // Predicted band = recency-weighted mean of the last 3 results per skill.
  const predicted = Object.fromEntries(
    SKILLS.map((sk) => {
      const last = history.filter((h) => h.skill === sk).slice(-3);
      if (!last.length) return [sk, null];
      const weights = last.map((_, i) => i + 1);
      const v = last.reduce((acc, h, i) => acc + h.band * weights[i], 0) / weights.reduce((a, b) => a + b, 0);
      return [sk, halfRound(v)];
    }),
  ) as Record<Skill, number | null>;
  const pv = SKILLS.map((s) => predicted[s]);
  const predictedOverall = pv.every((v) => v != null) ? overallBand(pv as number[]) : null;

  const mod = profile?.module ?? "academic";
  const estimated = Object.fromEntries(
    SKILLS.map((sk) => {
      const recent = objective[sk].slice(-40);
      if (predicted[sk] != null || (sk !== "listening" && sk !== "reading") || recent.length < 5) return [sk, null];
      const band = indicativeBand(recent.filter(Boolean).length, recent.length, sk, mod);
      return [sk, band == null ? null : { band, questions: recent.length }];
    }),
  ) as Analytics["estimated"];
  const ev = SKILLS.map((s) => predicted[s] ?? estimated[s]?.band ?? null);
  const estimatedOverall = predictedOverall == null && ev.every((v) => v != null) ? overallBand(ev as number[]) : null;

  const byType = [...typeAgg.values()]
    .map((t) => ({ ...t, label: QTYPE_LABEL[t.type], accuracy: Math.round((t.correct / t.total) * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy);

  const lastN = (arr: number[]) => arr.slice(-5);
  const writingCriteria = Object.keys(wCrit).length
    ? Object.fromEntries(Object.entries(wCrit).map(([k, v]) => [k, Math.round((avg(lastN(v)) ?? 0) * 10) / 10]))
    : null;
  const speakingCriteria = Object.keys(sCrit).length
    ? Object.fromEntries(Object.entries(sCrit).map(([k, v]) => [k, Math.round((avg(lastN(v)) ?? 0) * 10) / 10]))
    : null;

  // ─── Weak points ───
  const target = profile?.targetBand ?? 7;
  const weaknesses: Weakness[] = [];
  for (const t of byType) {
    if (t.total >= 3 && t.accuracy < 70) {
      weaknesses.push({
        title: `${t.label} (${t.skill})`,
        detail: `${t.correct}/${t.total} correct (${t.accuracy}%). ${t.accuracy < 50 ? "This question type is costing you a lot of marks." : "Improving this type is a quick win."}`,
        skill: t.skill,
        severity: Math.min(100, (75 - t.accuracy) * 1.4 + Math.min(t.total, 20)),
        link: `/practice?skill=${t.skill}&focus=${t.type}`,
      });
    }
  }
  const critWeak = (crit: Record<string, number> | null, skill: Skill) => {
    if (!crit) return;
    const goal = profile?.targetSkillBands?.[skill] ?? target;
    for (const [k, v] of Object.entries(crit)) {
      if (v < goal) {
        weaknesses.push({
          title: `${criterionLabel(k)} (${skill})`,
          detail: `Averaging band ${v} vs. your target ${goal}.`,
          skill,
          severity: Math.min(100, (goal - v) * 35 + 10),
          link: skill === "writing" ? `/practice?skill=writing&focus=${k === "taskResponse" ? "task1" : "task2"}` : `/practice?skill=speaking&focus=part${k === "fluencyCoherence" ? 2 : 3}`,
        });
      }
    }
  };
  critWeak(writingCriteria, "writing");
  critWeak(speakingCriteria, "speaking");
  for (const sk of SKILLS) {
    const p = predicted[sk];
    const goal = profile?.targetSkillBands?.[sk] ?? target;
    if (p != null && p < goal - 0.5 && !weaknesses.some((w) => w.skill === sk)) {
      weaknesses.push({
        title: `${sk[0].toUpperCase() + sk.slice(1)} band below target`,
        detail: `Predicted ${p} vs. target ${goal}.`,
        skill: sk,
        severity: (goal - p) * 30,
        link: `/practice?skill=${sk}`,
      });
    }
  }
  weaknesses.sort((a, b) => b.severity - a.severity);

  const strengths: string[] = [];
  for (const t of byType) if (t.total >= 4 && t.accuracy >= 85) strengths.push(`${t.label} (${t.skill}) — ${t.accuracy}% accuracy`);
  for (const sk of SKILLS) {
    const p = predicted[sk];
    if (p != null && p >= (profile?.targetSkillBands?.[sk] ?? target)) strengths.push(`${sk[0].toUpperCase() + sk.slice(1)} is at or above your target (${p})`);
  }

  // Streak (consecutive days up to today/yesterday)
  const activeDays = [...days].sort();
  let streakDays = 0;
  const d = new Date();
  const fmt = (x: Date) => x.toISOString().slice(0, 10);
  if (!days.has(fmt(d))) d.setDate(d.getDate() - 1);
  while (days.has(fmt(d))) {
    streakDays++;
    d.setDate(d.getDate() - 1);
  }

  return {
    totals: {
      attempts: attempts.length,
      fullMocks: attempts.filter((a) => a.kind === "full" && a.status === "completed").length,
      sectionTests: attempts.filter((a) => a.kind === "section" && a.status === "completed").length,
      practice: attempts.filter((a) => a.kind === "practice" && a.status === "completed").length,
      questions,
      minutes: Math.round(seconds / 60),
    },
    latest,
    predicted,
    predictedOverall,
    estimated,
    estimatedOverall,
    history,
    overallHistory,
    byType,
    writingCriteria,
    speakingCriteria,
    errorCategories: [...errCat.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
    weaknesses: weaknesses.slice(0, 8),
    strengths: strengths.slice(0, 6),
    streakDays,
    activeDays,
    lastActive: activeDays[activeDays.length - 1] ?? null,
  };
}

/** Compact text summary of a student's data, used as context for the AI coach. */
export function analyticsSummary(a: Analytics, p: Profile | null): string {
  const lines: string[] = [];
  if (p) {
    lines.push(
      `Student: ${p.name}. Module: ${p.module}. Target overall band: ${p.targetBand}. ${p.examDate ? `Exam date: ${p.examDate}.` : "No exam date set."} ` +
        `${p.destination ? `Goal: study in ${p.destination}.` : ""} ${p.currentLevel ? `Self-estimated level: ${p.currentLevel}.` : ""} ` +
        `${p.dailyMinutes ? `Can study ${p.dailyMinutes} min/day.` : ""} ${p.nativeLanguage ? `First language: ${p.nativeLanguage}.` : ""}`,
    );
  }
  lines.push(
    `Activity: ${a.totals.fullMocks} full mocks, ${a.totals.sectionTests} section tests, ${a.totals.practice} practice sessions, ${a.totals.questions} objective questions, ~${a.totals.minutes} minutes. Streak ${a.streakDays} days.`,
  );
  lines.push(`Predicted bands: ${SKILLS.map((s) => `${s} ${a.predicted[s] ?? "n/a"}`).join(", ")}; overall ${a.predictedOverall ?? "n/a"}.`);
  const recent = a.history.slice(-10).map((h) => `${h.date.slice(0, 10)} ${h.skill} ${h.band}`);
  if (recent.length) lines.push(`Recent results: ${recent.join("; ")}.`);
  if (a.byType.length) lines.push(`Question-type accuracy: ${a.byType.map((t) => `${t.skill}/${t.label} ${t.accuracy}% (${t.total})`).join("; ")}.`);
  if (a.writingCriteria) lines.push(`Writing criteria avg: ${Object.entries(a.writingCriteria).map(([k, v]) => `${criterionLabel(k)} ${v}`).join(", ")}.`);
  if (a.speakingCriteria) lines.push(`Speaking criteria avg: ${Object.entries(a.speakingCriteria).map(([k, v]) => `${criterionLabel(k)} ${v}`).join(", ")}.`);
  if (a.errorCategories.length) lines.push(`Most frequent error categories: ${a.errorCategories.slice(0, 6).map((e) => `${e.category} (${e.count})`).join(", ")}.`);
  if (a.weaknesses.length) lines.push(`Detected weak points: ${a.weaknesses.map((w) => `${w.title}: ${w.detail}`).join(" | ")}.`);
  return lines.join("\n");
}
