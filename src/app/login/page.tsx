"use client";
import { Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, ErrorBox } from "@/components/ui";
import { Wordmark } from "@/components/AppShell";

const FIREBASE = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const FRIENDLY: Record<string, string> = {
  "auth/popup-blocked": "Your browser blocked the Google pop-up. Allow pop-ups for this site and try again.",
  "auth/unauthorized-domain": "This domain isn't allowed yet. In Firebase → Authentication → Settings → Authorized domains, add it.",
  "auth/operation-not-allowed": "Google sign-in isn't enabled. In Firebase → Authentication → Sign-in method, enable Google.",
  "auth/invalid-api-key": "The Firebase API key is wrong. Check NEXT_PUBLIC_FIREBASE_API_KEY in .env and rebuild.",
  "auth/network-request-failed": "Network error. Check your connection and try again.",
};

/** Only same-site paths, so ?next= can't send you to another website. */
function nextPath() {
  const n = new URLSearchParams(window.location.search).get("next") ?? "/";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/login") ? n : "/";
}

export default function LoginPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { mode: string; user: unknown }) => {
        if (d.user || d.mode === "off") window.location.replace(nextPath());
        else setMode(d.mode);
      })
      .catch(() => setMode("on"));
  }, []);

  async function signIn() {
    setBusy(true);
    setError("");
    try {
      const [{ initializeApp, getApps }, { getAuth, GoogleAuthProvider, signInWithPopup, signOut }] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
      const app = getApps()[0] ?? initializeApp(FIREBASE);
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const cred = await signInWithPopup(auth, provider);
      const idToken = await cred.user.getIdToken();
      // The site keeps its own session cookie; the Firebase browser session isn't needed after this.
      await signOut(auth).catch(() => {});
      const res = await fetch("/api/auth/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? `Sign-in failed (${res.status})`);
      window.location.replace(nextPath());
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") setError(FRIENDLY[code] ?? (e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden">
      {/* soft, slowly drifting colour in the background */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="drift absolute -left-32 -top-40 size-[34rem] rounded-full bg-brand-100/70 blur-3xl" />
        <div className="drift absolute -bottom-48 -right-24 size-[30rem] rounded-full bg-[#f6d8dd]/60 blur-3xl" style={{ animationDelay: "-11s" }} />
      </div>
      <div className="h-1 bg-accent" aria-hidden />
      <div className="grid flex-1 place-items-center px-5 py-10">
        <div className="scale-in w-full max-w-md rounded-md border border-line bg-surface shadow-[0_24px_48px_-28px_rgba(23,63,115,0.35)]">
          <div className="border-b border-line px-8 py-5">
            <Wordmark />
          </div>
          <div className="px-8 py-7">
            <h1 className="text-[22px] font-bold tracking-tight">Sign in</h1>
            <p className="mt-1 text-sm text-muted">Sign in to take your tests and see your results and progress.</p>

            {mode === "misconfigured" ? (
              <div className="mt-6">
                <ErrorBox error="Sign-in isn't set up on this server yet. Check the Firebase settings in .env." />
              </div>
            ) : (
              <Button variant="secondary" size="lg" className="mt-6 w-full enabled:hover:shadow-[0_8px_18px_-12px_rgba(23,63,115,0.5)]" loading={busy || mode === null} onClick={() => void signIn()}>
                <GoogleMark /> Continue with Google
              </Button>
            )}
            {error && (
              <div className="mt-4 text-left">
                <ErrorBox error={error} />
              </div>
            )}
            <p className="mt-6 flex items-center gap-1.5 border-t border-line pt-4 text-xs text-muted">
              <Lock className="size-3.5" aria-hidden /> Private: only approved accounts can sign in.
            </p>
          </div>
        </div>
      </div>
      <p className="px-5 pb-5 text-center text-xs text-faint">Not affiliated with IELTS, the British Council, IDP or Cambridge.</p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
