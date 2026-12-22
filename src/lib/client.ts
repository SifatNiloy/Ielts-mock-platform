"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export class ApiError extends Error {
  details?: string[];
  constructor(message: string, details?: string[]) {
    super(message);
    this.details = details;
  }
}

export async function api<T = Record<string, unknown>>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(url, {
    ...rest,
    headers: json !== undefined ? { "Content-Type": "application/json", ...(rest.headers ?? {}) } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: "no-store",
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON */
  }
  if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    // Session ended: go to sign-in and come back here afterwards. A full page load is intended (fresh session state).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }
  if (!res.ok) {
    const d = data as { error?: string; details?: string[] } | null;
    throw new ApiError(d?.error ?? `Request failed (${res.status})`, d?.details);
  }
  return data as T;
}

export function useApi<T>(url: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!!url);
  const reload = useCallback(async () => {
    if (!url) return;
    try {
      setData(await api<T>(url));
      setError(null);
    } catch (e) {
      setError(e as ApiError);
    } finally {
      setLoading(false);
    }
  }, [url]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void reload(), [reload, ...deps]);
  return { data, error, loading, reload, setData };
}

export interface JobState {
  id: string;
  status: "running" | "done" | "error";
  progress: string;
  label: string;
  result?: Record<string, unknown>;
  error?: string;
  details?: string[];
}

/** Poll a background job until it finishes. */
export function useJob(onDone?: (job: JobState) => void) {
  const [job, setJob] = useState<JobState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  const poll = useCallback((id: string) => {
    const tick = async () => {
      try {
        const { job } = await api<{ job: JobState }>(`/api/jobs/${id}`);
        setJob(job);
        if (job.status === "running") timer.current = setTimeout(tick, 1500);
        else done.current?.(job);
      } catch (e) {
        setJob((j) => (j ? { ...j, status: "error", error: (e as Error).message } : j));
      }
    };
    void tick();
  }, []);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const start = useCallback(
    async (url: string, json: unknown) => {
      if (timer.current) clearTimeout(timer.current);
      setJob({ id: "", status: "running", progress: "Starting…", label: "" });
      try {
        const res = await api<{ job: JobState }>(url, { method: "POST", json });
        setJob(res.job);
        poll(res.job.id);
      } catch (e) {
        setJob({ id: "", status: "error", progress: "", label: "", error: (e as Error).message, details: (e as ApiError).details });
      }
    },
    [poll],
  );
  return { job, start, reset: () => setJob(null), running: job?.status === "running" };
}

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function fmtDate(iso?: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function useProfile() {
  return useApi<{ profile: import("./types").Profile | null }>("/api/profile");
}

/** Start a background job and resolve when it completes (polling). */
export async function runJob(url: string, json: unknown, onProgress?: (msg: string) => void): Promise<JobState> {
  const { job } = await api<{ job: JobState }>(url, { method: "POST", json });
  for (;;) {
    await new Promise((r) => setTimeout(r, 1500));
    const { job: j } = await api<{ job: JobState }>(`/api/jobs/${job.id}`);
    onProgress?.(j.progress);
    if (j.status === "done") return j;
    if (j.status === "error") throw new ApiError(j.error ?? "Job failed", j.details);
  }
}

export interface TestSummary {
  id: string;
  skill: import("./types").Skill;
  module: import("./types").Module;
  title: string;
  source: "seed" | "ai";
  purpose: "mock" | "practice";
  focus?: string;
  difficulty?: string;
  createdAt: string;
  questions?: number;
}
