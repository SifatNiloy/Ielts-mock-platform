import { cookies } from "next/headers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { authConfig, createSession, misconfiguredReason, readSession, SESSION_COOKIE, sessionCookie } from "@/lib/auth";

// Google's public keys for Firebase ID tokens (jose caches them).
const FIREBASE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

/** Who is signed in. */
export async function GET() {
  const { mode } = authConfig();
  const user = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  return Response.json({ mode, user: user ? { email: user.email, name: user.name } : null });
}

/** Exchange a Firebase ID token (from Google sign-in) for a session cookie. Body: { idToken } */
export async function POST(req: Request) {
  const { mode, projectId, allowed } = authConfig();
  if (mode === "off") return Response.json({ error: "Sign-in is turned off on this server." }, { status: 400 });
  if (mode === "misconfigured") return Response.json({ error: misconfiguredReason() }, { status: 503 });

  let idToken = "";
  try {
    idToken = String(((await req.json()) as { idToken?: unknown }).idToken ?? "");
  } catch {
    /* handled below */
  }
  if (!idToken) return Response.json({ error: "Missing sign-in token." }, { status: 400 });

  let claims: { email?: string; email_verified?: boolean; name?: string; firebase?: { sign_in_provider?: string } };
  try {
    ({ payload: claims } = await jwtVerify<typeof claims>(idToken, FIREBASE_KEYS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ["RS256"],
    }));
  } catch (e) {
    console.warn("[auth] rejected Firebase token:", (e as Error).message);
    return Response.json({ error: "Google sign-in could not be verified. Please try again." }, { status: 401 });
  }

  const email = (claims.email ?? "").toLowerCase();
  if (claims.firebase?.sign_in_provider !== "google.com" || !email || claims.email_verified !== true)
    return Response.json({ error: "Please sign in with a verified Google account." }, { status: 403 });
  if (!allowed.includes(email)) {
    console.warn(`[auth] sign-in refused for ${email} (not in ALLOWED_EMAILS)`);
    return Response.json({ error: `${email} does not have access to this site.` }, { status: 403 });
  }

  const jar = await cookies();
  jar.set(sessionCookie(await createSession({ email, name: claims.name })));
  return Response.json({ user: { email, name: claims.name } });
}

/** Sign out. */
export async function DELETE() {
  (await cookies()).set(sessionCookie("", 0));
  return Response.json({ ok: true });
}
