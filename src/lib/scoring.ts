import type { ItemResult, QuestionGroup, QType } from "./types";
import { COMPLETION_TYPES } from "./types";

/** Normalise free-text answers the way IELTS markers effectively do. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[£$€¥]/g, "")
    .replace(/(\d),(\d{3})/g, "$1$2") // 1,000 → 1000
    .replace(/[.,;:!?"()]/g, " ")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function stripArticles(s: string) {
  return s.replace(/^(the|a|an) /, "");
}

const OPTION_ALIASES: Record<string, string> = {
  t: "true",
  f: "false",
  ng: "not given",
  y: "yes",
  n: "no",
  "not-given": "not given",
  notgiven: "not given",
};

export function countWords(s: string): number {
  const t = s.trim();
  if (!t) return 0;
  return t.split(/\s+/).filter(Boolean).length;
}

function isOptionType(t: QType) {
  return !COMPLETION_TYPES.includes(t);
}

export function isCorrect(group: QuestionGroup, given: string, expected: string[]): boolean {
  const g = normalize(given ?? "");
  if (!g) return false;

  if (isOptionType(group.type) || (group.options && group.options.length > 0)) {
    const gg = OPTION_ALIASES[g] ?? g;
    return expected.some((e) => {
      const ee = normalize(e);
      return (OPTION_ALIASES[ee] ?? ee) === gg;
    });
  }

  // Completion: enforce the word limit as in the real exam.
  // Hyphenated words count as one word; "AND/OR A NUMBER" permits one extra number.
  if (group.maxWords) {
    const tokens = g.split(" ").filter(Boolean);
    const numeric = tokens.filter((t) => /^[\d.:/]+(am|pm|st|nd|rd|th|%)?$/.test(t)).length;
    const words = tokens.length - numeric;
    const allowedNumbers = group.allowNumber ? 1 : 0;
    if (group.allowNumber) {
      if (words > group.maxWords || numeric > allowedNumbers + Math.max(0, group.maxWords - words)) return false;
    } else if (tokens.length > group.maxWords) {
      return false;
    }
  }
  return expected.some((e) => {
    const ee = normalize(e);
    return ee === g || stripArticles(ee) === stripArticles(g);
  });
}

/**
 * Mark all groups. For "choose TWO/THREE letters" groups, each correct letter
 * earns one mark regardless of the order it was entered in.
 */
export function markGroups(
  groups: QuestionGroup[],
  answers: Record<string, string>,
  part: number,
): ItemResult[] {
  const out: ItemResult[] = [];
  for (const group of groups) {
    if (group.type === "mcq_multi") {
      const correctSet = new Set(group.questions.flatMap((q) => q.answer.map((a) => a.toUpperCase())));
      const givenLetters = group.questions
        .map((q) => (answers[q.number] ?? "").toUpperCase().trim())
        .filter(Boolean);
      const used = new Set<string>();
      const expectedSorted = [...correctSet].sort();
      group.questions.forEach((q, i) => {
        const given = givenLetters[i] ?? "";
        const ok = !!given && correctSet.has(given) && !used.has(given);
        if (ok) used.add(given);
        out.push({
          number: q.number,
          type: group.type,
          part,
          correct: ok,
          given,
          expected: expectedSorted,
          explanation: q.explanation,
          evidence: q.evidence,
        });
      });
      continue;
    }
    for (const q of group.questions) {
      const given = answers[q.number] ?? "";
      out.push({
        number: q.number,
        type: group.type,
        part,
        correct: isCorrect(group, given, q.answer),
        given,
        expected: q.answer,
        explanation: q.explanation,
        evidence: q.evidence,
      });
    }
  }
  return out;
}

export function allQuestionNumbers(groups: QuestionGroup[]): number[] {
  return groups.flatMap((g) => g.questions.map((q) => q.number));
}
