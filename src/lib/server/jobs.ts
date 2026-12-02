import "server-only";
import { newId } from "./db";

export interface Job {
  id: string;
  kind: string;
  label: string;
  status: "running" | "done" | "error";
  progress: string;
  startedAt: string;
  finishedAt?: string;
  result?: Record<string, unknown>;
  error?: string;
  details?: string[];
}

const g = globalThis as unknown as { __jobs?: Map<string, Job> };
const jobs = (g.__jobs ??= new Map());

export function startJob(
  kind: string,
  label: string,
  run: (progress: (msg: string) => void) => Promise<Record<string, unknown>>,
): Job {
  const job: Job = { id: newId("job"), kind, label, status: "running", progress: "Starting…", startedAt: new Date().toISOString() };
  jobs.set(job.id, job);
  // Fire and forget; state is polled via /api/jobs/:id
  void (async () => {
    try {
      job.result = await run((m) => (job.progress = m));
      job.status = "done";
      job.progress = "Done";
    } catch (e) {
      job.status = "error";
      job.error = (e as Error).message;
      job.details = (e as { details?: string[] }).details;
      console.error(`[job ${kind}]`, e);
    } finally {
      job.finishedAt = new Date().toISOString();
    }
  })();
  // prune old jobs
  for (const [id, j] of jobs) if (j.finishedAt && Date.now() - new Date(j.finishedAt).getTime() > 3_600_000) jobs.delete(id);
  return job;
}

export function getJob(id: string) {
  return jobs.get(id) ?? null;
}

export function listJobs() {
  return [...jobs.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}
