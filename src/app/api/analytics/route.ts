import { computeAnalytics } from "@/lib/analytics";
import { getProfile, listAttempts } from "@/lib/server/db";
import { fail, ok } from "@/lib/server/http";

export async function GET() {
  try {
    const [attempts, profile] = await Promise.all([listAttempts(), getProfile()]);
    return ok({ analytics: computeAnalytics(attempts, profile), profile });
  } catch (e) {
    return fail(e);
  }
}
