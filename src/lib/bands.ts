import type { Module } from "./types";

/**
 * Raw score (out of 40) → band score conversion tables.
 * These mirror the conversion tables IELTS publishes with official practice
 * materials. Exact cut-offs vary slightly between test versions (they are
 * equated for difficulty), so these are the standard published reference points.
 */
const LISTENING: [number, number][] = [
  [39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6],
  [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1],
];

const READING_ACADEMIC: [number, number][] = [
  [39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6],
  [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1],
];

const READING_GENERAL: [number, number][] = [
  [40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6],
  [27, 5.5], [23, 5], [19, 4.5], [15, 4], [12, 3.5], [9, 3], [6, 2.5], [4, 2], [1, 1],
];

function lookup(table: [number, number][], raw: number): number {
  for (const [min, band] of table) if (raw >= min) return band;
  return 0;
}

export function listeningBand(raw: number): number {
  return lookup(LISTENING, raw);
}

export function readingBand(raw: number, module: Module): number {
  return lookup(module === "general" ? READING_GENERAL : READING_ACADEMIC, raw);
}

/** Scale a partial (practice) raw score to an indicative /40 band. */
export function indicativeBand(raw: number, total: number, kind: "listening" | "reading", module: Module) {
  if (!total) return null;
  const scaled = Math.round((raw / total) * 40);
  return kind === "listening" ? listeningBand(scaled) : readingBand(scaled, module);
}

/**
 * Overall band: mean of four skills, rounded to the nearest half band.
 * Official rule: .25 rounds up to .5, .75 rounds up to the next whole band.
 */
export function overallBand(bands: number[]): number | null {
  if (bands.length !== 4 || bands.some((b) => b == null || Number.isNaN(b))) return null;
  const avg = bands.reduce((a, b) => a + b, 0) / 4;
  const whole = Math.floor(avg);
  const frac = avg - whole;
  if (frac < 0.25) return whole;
  if (frac < 0.75) return whole + 0.5;
  return whole + 1;
}

/** Writing/Speaking criterion averages: rounded down to the nearest half band. */
export function roundDownHalf(n: number): number {
  return Math.floor(n * 2 + 1e-9) / 2;
}

export function clampBand(n: unknown): number {
  const v = typeof n === "number" ? n : parseFloat(String(n));
  if (Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(9, Math.round(v * 2) / 2));
}

/** Writing band: Task 2 carries twice the weight of Task 1. */
export function writingBand(task1: number | null, task2: number | null): number | null {
  if (task1 == null && task2 == null) return null;
  if (task1 == null) return task2;
  if (task2 == null) return task1;
  return roundDownHalf((task1 + 2 * task2) / 3);
}

export function bandLabel(b: number | null | undefined): string {
  if (b == null) return "—";
  return Number.isInteger(b) ? `${b}.0` : `${b}`;
}

export const BAND_MEANING: Record<number, string> = {
  9: "Expert user",
  8: "Very good user",
  7: "Good user",
  6: "Competent user",
  5: "Modest user",
  4: "Limited user",
  3: "Extremely limited user",
  2: "Intermittent user",
  1: "Non-user",
  0: "Did not attempt",
};

export function bandMeaning(b: number | null | undefined) {
  if (b == null) return "";
  return BAND_MEANING[Math.floor(b)] ?? "";
}
