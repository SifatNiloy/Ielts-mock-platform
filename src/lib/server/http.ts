import "server-only";
import { AIError } from "./gemini";

export type Ctx<K extends string = "id"> = { params: Promise<Record<K, string>> };

export function ok(data: unknown, init?: ResponseInit) {
  return Response.json(data, init);
}

export function fail(e: unknown, status = 500) {
  const err = e as Error & { details?: string[] };
  console.error("[api]", err?.message, err?.details ?? "");
  return Response.json(
    { error: err?.message ?? String(e), details: err instanceof AIError ? err.details : undefined },
    { status: err instanceof AIError ? 503 : status },
  );
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}
