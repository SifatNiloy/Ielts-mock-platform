import { jwtVerify, SignJWT } from "jose";

/**
 * Sign-in gate. The student signs in with Google through Firebase on /login; the server checks the Firebase ID token
 * once, then issues its own signed session cookie. The proxy checks that cookie on every request.
 *
 * Modes:
 *  - "on":            Firebase project, AUTH_SECRET and ALLOWED_EMAILS are all set.
 *  - "off":           nothing is configured and this is not a production server (local use), or AUTH_DISABLED=1 locally.
 *  - "misconfigured": production without full config, or a partial config. Everything is blocked, so a forgotten
 *                     setting can never leave the site open.
 */
export const SESSION_COOKIE = "ielts_session";
export const SESSION_DAYS = 30;

export interface SessionUser {
  email: string;
  name?: string;
}

export type AuthMode = "on" | "off" | "misconfigured";

export function authConfig() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "";
  const secret = process.env.AUTH_SECRET?.trim() || "";
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const production = process.env.NODE_ENV === "production";
  const anySet = !!(projectId || secret || allowed.length);
  const complete = !!(projectId && secret.length >= 32 && allowed.length);
  let mode: AuthMode;
  if (process.env.AUTH_DISABLED === "1" && !production) mode = "off";
  else if (complete) mode = "on";
  else if (!anySet && !production) mode = "off";
  else mode = "misconfigured";
  return { projectId, secret, allowed, mode };
}

export function misconfiguredReason(): string {
  const { projectId, secret, allowed } = authConfig();
  const missing: string[] = [];
  if (!projectId) missing.push("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  if (secret.length < 32) missing.push("AUTH_SECRET (at least 32 characters)");
  if (!allowed.length) missing.push("ALLOWED_EMAILS");
  return `Sign-in is not set up. Add ${missing.join(", ")} to .env, then rebuild and restart.`;
}

const key = (secret: string) => new TextEncoder().encode(secret);

export async function createSession(user: SessionUser): Promise<string> {
  const { secret } = authConfig();
  return new SignJWT({ name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.email)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(key(secret));
}

/** The signed-in user, or null. Also re-checks the allowlist, so removing an email signs that account out. */
export async function readSession(token: string | undefined): Promise<(SessionUser & { exp: number }) | null> {
  const { secret, allowed, mode } = authConfig();
  if (mode !== "on" || !token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    const email = (payload.sub ?? "").toLowerCase();
    if (!email || !allowed.includes(email)) return null;
    return { email, name: typeof payload.name === "string" ? payload.name : undefined, exp: payload.exp ?? 0 };
  } catch {
    return null;
  }
}

export function sessionCookie(value: string, maxAge = SESSION_DAYS * 86400) {
  return {
    name: SESSION_COOKIE,
    value,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}
