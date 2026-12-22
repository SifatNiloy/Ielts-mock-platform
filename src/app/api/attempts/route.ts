import { listAttempts, getProfile } from "@/lib/server/db";
import { createAttempt } from "@/lib/server/attempts";
import { body, fail, ok } from "@/lib/server/http";
import { ensureStock } from "@/lib/server/stock";
import type { Attempt, Module, Skill } from "@/lib/types";

export async function GET() {
  try {
    const attempts = await listAttempts();
    return ok({
      attempts: attempts.map((a) => ({
        id: a.id,
        kind: a.kind,
        mode: a.mode,
        module: a.module,
        title: a.title,
        createdAt: a.createdAt,
        completedAt: a.completedAt,
        status: a.status,
        overallBand: a.overallBand,
        sections: a.sections.map((s) => ({ skill: s.skill, testId: s.testId, status: s.status, band: s.result?.band ?? null, raw: s.result?.raw, total: s.result?.total })),
      })),
    });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: Request) {
  try {
    const b = await body<{ kind: Attempt["kind"]; module?: Module; title?: string; sections: { skill: Skill; testId: string }[] }>(req);
    const profile = await getProfile();
    const attempt = await createAttempt({
      kind: b.kind,
      module: b.module ?? profile?.module ?? "academic",
      title: b.title,
      sections: b.sections,
    });
    void ensureStock(); // a test was just used: prepare the next one in the background
    return ok({ attempt });
  } catch (e) {
    return fail(e, 400);
  }
}
