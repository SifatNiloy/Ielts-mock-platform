import { NextResponse, type NextRequest } from "next/server";
import { authConfig, createSession, misconfiguredReason, readSession, SESSION_COOKIE, sessionCookie } from "@/lib/auth";

// Reachable without a session: the sign-in page and the endpoint it posts the Google token to.
const PUBLIC = ["/login", "/api/auth/session"];
const RENEW_BELOW = 15 * 86400; // refresh the cookie when less than 15 days remain

export async function proxy(req: NextRequest) {
  const { mode } = authConfig();
  if (mode === "off") return NextResponse.next();

  const { pathname, search } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  if (mode === "misconfigured") {
    const msg = misconfiguredReason();
    return isApi ? NextResponse.json({ error: msg }, { status: 503 }) : new NextResponse(msg, { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();

  const user = await readSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (user) {
    const res = NextResponse.next();
    if (user.exp - Date.now() / 1000 < RENEW_BELOW) res.cookies.set(sessionCookie(await createSession(user)));
    return res;
  }

  if (isApi) return NextResponse.json({ error: "Your session has ended. Please sign in again." }, { status: 401 });
  // Behind Caddy/Nginx the app itself listens on localhost, so use the public host and scheme the reverse proxy forwards.
  const h = req.headers;
  const host = h.get("x-forwarded-host")?.split(",")[0].trim() || h.get("host") || req.nextUrl.host;
  const proto = h.get("x-forwarded-proto")?.split(",")[0].trim() || req.nextUrl.protocol.replace(":", "");
  const next = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(`${proto}://${host}/login${next}`);
}

export const config = {
  // Everything except Next's build assets. Pages, API routes, recordings and audio all need a session.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
