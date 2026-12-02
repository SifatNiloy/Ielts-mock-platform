import { getProfile, saveProfile } from "@/lib/server/db";
import { body, fail, ok } from "@/lib/server/http";
import type { Profile } from "@/lib/types";

export async function GET() {
  try {
    return ok({ profile: await getProfile() });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(req: Request) {
  try {
    const b = await body<Partial<Profile>>(req);
    const prev = await getProfile();
    const now = new Date().toISOString();
    const target = Number(b.targetBand ?? prev?.targetBand ?? 7);
    const profile: Profile = {
      name: String(b.name ?? prev?.name ?? "Student").slice(0, 60),
      module: b.module === "general" ? "general" : b.module === "academic" ? "academic" : (prev?.module ?? "academic"),
      targetBand: Math.min(9, Math.max(4, Math.round(target * 2) / 2)),
      targetSkillBands: b.targetSkillBands ?? prev?.targetSkillBands,
      examDate: b.examDate ?? prev?.examDate,
      destination: b.destination ?? prev?.destination,
      purpose: b.purpose ?? prev?.purpose,
      currentLevel: b.currentLevel ?? prev?.currentLevel,
      dailyMinutes: b.dailyMinutes != null ? Number(b.dailyMinutes) : prev?.dailyMinutes,
      nativeLanguage: b.nativeLanguage ?? prev?.nativeLanguage,
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    };
    return ok({ profile: await saveProfile(profile) });
  } catch (e) {
    return fail(e);
  }
}
