import "server-only";
import { generateJson, generateText, FAST_MODELS } from "./gemini";
import { PlanS } from "./schemas";
import { analyticsSummary, computeAnalytics } from "../analytics";
import { getCoach, getProfile, getTest, listAttempts, saveCoach } from "./db";
import type { Attempt, ChatMessage, ListeningContent, ReadingContent, StudyPlan } from "../types";
import { QTYPE_LABEL } from "../types";

const COACH_SYSTEM = `You are "Coach", a warm but rigorous IELTS tutor and ex-examiner helping a student prepare for IELTS to study abroad.
You know the exam inside out: format, timing, all question types and strategies, the official band descriptors, and common pitfalls.
You personalise everything using the student's data. Be specific and practical; prefer concrete drills, techniques and examples over generic advice.
Never invent scores the student hasn't achieved. Keep answers focused; use short paragraphs and bullet points (markdown). Format links as [short label](/path) with the path only inside the parentheses. Never use LaTeX or $...$ maths notation; write symbols such as → directly.

The platform has these features you can point to with links:
- Full mock test: /mock   - Section tests: /mock   - Practice drills: /practice (e.g. /practice?skill=reading&focus=tfng, focus values: any question type such as tfng, ynng, matching_headings, matching_information, matching_features, matching_sentence_endings, summary_completion, note_completion, sentence_completion, table_completion, flow_chart_completion, mcq, mcq_multi, form_completion, map_labelling, short_answer; writing focus task1/task2; speaking focus part1/part2/part3)
- Progress analytics: /progress   - Resources & strategy guides: /resources`;

async function context() {
  const [profile, attempts] = await Promise.all([getProfile(), listAttempts()]);
  const analytics = computeAnalytics(attempts, profile);
  return { profile, attempts, analytics, summary: analyticsSummary(analytics, profile) };
}

function daysUntil(date?: string) {
  if (!date) return null;
  const d = Math.ceil((new Date(date).getTime() - Date.now()) / 86_400_000);
  return Number.isFinite(d) ? d : null;
}

export async function buildStudyPlan(): Promise<StudyPlan> {
  const { profile, summary } = await context();
  const left = daysUntil(profile?.examDate);
  const prompt = `Create a personalised IELTS study plan for this student.

STUDENT DATA:
${summary}
${left != null ? `Days until exam: ${left}.` : ""}
Today is ${new Date().toDateString()}.

Requirements:
- "summary": 3-5 sentences: where they are now, the gap to target, and the strategy.
- "predictedBand": your estimate of their current overall band from the data (null if there is not enough data).
- "focusAreas": the 3-5 highest-impact areas, ordered by impact on their overall band. Each with "why" (cite their data) and 3-5 specific "actions" (techniques, drills, habits).
- "weeklyPlan": 7 days (Monday..Sunday) of tasks fitting ${profile?.dailyMinutes ?? 60} minutes/day. Mix skills by need; include at least one full mock or section test per week when the exam is near. Give each task a "link" to the matching platform page where possible.
- "tips": 4-6 exam-day / strategy tips tailored to their weaknesses.
If there is little or no data, design a diagnostic-first plan (start with a full mock test) using their target and self-estimated level.

Return ONLY JSON: {"summary": "...", "predictedBand": 6.5, "focusAreas": [{"title": "...", "skill": "reading", "why": "...", "actions": ["..."]}], "weeklyPlan": [{"day": "Monday", "tasks": [{"title": "...", "skill": "reading", "minutes": 30, "link": "/practice?skill=reading&focus=tfng"}]}], "tips": ["..."]}`;

  const plan = await generateJson(prompt, PlanS, { system: COACH_SYSTEM, temperature: 0.5, purpose: "coach-plan" });
  const sp: StudyPlan = { ...plan, predictedBand: plan.predictedBand ?? null, createdAt: new Date().toISOString() };
  const coach = await getCoach();
  await saveCoach({ ...coach, plan: sp });
  return sp;
}

export async function coachChat(message: string): Promise<ChatMessage> {
  const { profile, summary } = await context();
  const coach = await getCoach();
  const history = coach.chat.slice(-16);
  const left = daysUntil(profile?.examDate);
  const prompt = `STUDENT DATA (live from the platform):
${summary}
${left != null ? `Days until exam: ${left}.` : ""}
${coach.plan ? `Current study plan summary: ${coach.plan.summary}` : ""}

CONVERSATION SO FAR:
${history.map((m) => `${m.role === "user" ? "Student" : "Coach"}: ${m.text}`).join("\n")}

Student: ${message}
Coach:`;
  const text = await generateText(prompt, { system: COACH_SYSTEM, temperature: 0.6, purpose: "coach-chat", models: FAST_MODELS() });
  const now = new Date().toISOString();
  const user: ChatMessage = { role: "user", text: message, at: now };
  const reply: ChatMessage = { role: "coach", text: text.trim(), at: now };
  await saveCoach({ ...coach, chat: [...coach.chat, user, reply].slice(-100) });
  return reply;
}

/** AI debrief of a finished Listening/Reading section: patterns in the mistakes. */
export async function reviewObjectiveSection(attempt: Attempt, sectionIndex: number): Promise<string> {
  const s = attempt.sections[sectionIndex];
  const test = await getTest(s.testId);
  if (!test || !s.result?.items) throw new Error("Nothing to review");
  const wrong = s.result.items.filter((i) => !i.correct);
  const qText = new Map<number, string>();
  const groups =
    s.skill === "reading"
      ? (test.content as ReadingContent).sections.flatMap((x) => x.groups)
      : (test.content as ListeningContent).parts.flatMap((x) => x.groups);
  for (const g of groups) for (const q of g.questions) qText.set(q.number, `${q.text ?? g.content?.slice(0, 120) ?? ""}`);
  const { summary } = await context();

  const prompt = `A student just finished an IELTS ${s.skill} ${attempt.kind === "practice" ? "practice drill" : "test"} and scored ${s.result.raw}/${s.result.total}${s.result.band != null ? ` (band ${s.result.band})` : ""}.

THEIR MISTAKES:
${wrong.map((w) => `Q${w.number} [${QTYPE_LABEL[w.type]}] "${qText.get(w.number)}" — they wrote "${w.given || "(blank)"}", correct: "${w.expected.join(" / ")}". Evidence: ${w.evidence ?? "n/a"}`).join("\n") || "None — perfect score."}

STUDENT HISTORY:
${summary}

Write a concise debrief in markdown:
1. **What happened** — group the mistakes into 2-4 patterns (e.g. falling for paraphrase distractors, word-limit errors, spelling, NOT GIVEN vs FALSE confusion, losing place in the audio) and cite question numbers.
2. **Fix it** — for each pattern, a specific technique to use next time.
3. **Next practice** — 2-3 specific drills with platform links (/practice?skill=${s.skill}&focus=<type>).
Keep it under 350 words.`;
  return (await generateText(prompt, { system: COACH_SYSTEM, temperature: 0.4, purpose: "attempt-review", models: FAST_MODELS() })).trim();
}
