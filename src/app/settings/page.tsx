"use client";
import { CheckCircle2, XCircle } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, useApi, useProfile } from "@/lib/client";
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner } from "@/components/ui";
import { ProfileForm } from "@/components/ProfileForm";

interface AIStatus {
  keysConfigured: number;
  textModels: string[];
  fastModels: string[];
  ttsModels: string[];
  cooling: { id: string; secondsLeft: number }[];
  recent: { at: string; model: string; key: number; status: string; ms: number; purpose: string }[];
  ping?: { ok: boolean; message: string };
  whisper?: { ok: boolean; reachable: boolean; enabled: boolean; loading?: boolean; error?: string | null; model?: string; device?: string; compute?: string };
}

export default function SettingsPage() {
  const router = useRouter();
  const profile = useProfile();
  const [saved, setSaved] = useState(false);
  const [ping, setPing] = useState(false);
  const status = useApi<AIStatus>("/api/status");
  const [pingRes, setPingRes] = useState<AIStatus["ping"]>();

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings" />
      <Card className="p-6">
        <h2 className="mb-4 font-semibold">Your profile</h2>
        {profile.loading ? <Spinner /> : <ProfileForm initial={profile.data?.profile} submitLabel="Save profile" onSaved={() => { setSaved(true); void profile.reload(); setTimeout(() => setSaved(false), 2500); }} />}
        {saved && <p className="mt-3 flex items-center gap-1.5 text-sm text-good"><CheckCircle2 className="size-4" aria-hidden /> Saved</p>}
      </Card>

      <Card className="p-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-semibold">AI connection</h2>
          <Button size="sm" variant="secondary" loading={ping} onClick={async () => { setPing(true); const r = await api<AIStatus>("/api/status?ping=1"); setPingRes(r.ping); status.setData(r); setPing(false); }}>Test connection</Button>
        </div>
        {status.loading ? <Spinner /> : status.error ? <ErrorBox error={status.error.message} /> : (
          <div className="space-y-3 text-sm">
            <p>
              <b>{status.data!.keysConfigured}</b> API key{status.data!.keysConfigured === 1 ? "" : "s"} loaded from <code>.env</code>. If one key hits its rate limit or errors, the next key — and then the next model — is used automatically.
            </p>
            <div>
              <p className="mb-1 font-medium text-muted">Models in order of preference</p>
              <div className="flex flex-wrap gap-1.5">{status.data!.textModels.map((m) => <Badge key={m} tone="brand">{m}</Badge>)}</div>
              <p className="mb-1 mt-2 font-medium text-muted">Voice (listening audio)</p>
              <div className="flex flex-wrap gap-1.5">{status.data!.ttsModels.map((m) => <Badge key={m}>{m}</Badge>)}</div>
            </div>
            {status.data!.whisper && (
              <div>
                <p className="mb-1 font-medium text-muted">Speech recognition (Speaking)</p>
                {!status.data!.whisper.enabled ? (
                  <p>Local Whisper is not installed — Gemini transcribes your speech instead. See the README to enable it.</p>
                ) : status.data!.whisper.ok ? (
                  <p className="flex flex-wrap items-center gap-1.5"><Badge tone="good">Running</Badge> <Badge tone="brand">Whisper {status.data!.whisper.model}</Badge> <Badge>{status.data!.whisper.device} · {status.data!.whisper.compute}</Badge></p>
                ) : status.data!.whisper.reachable ? (
                  <p>{status.data!.whisper.error ? `Whisper failed to load: ${status.data!.whisper.error}` : "Whisper is loading the model…"}</p>
                ) : (
                  <p>Whisper starts automatically the first time a Speaking test is marked (model load takes about 10–30 s). Until then Gemini is the fallback.</p>
                )}
              </div>
            )}
            {pingRes && (
              <p className={`flex items-start gap-1.5 ${pingRes.ok ? "text-good" : "text-bad"}`}>
                {pingRes.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> : <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />} {pingRes.message}
              </p>
            )}
            {status.data!.cooling.length > 0 && (
              <div>
                <p className="mb-1 font-medium text-muted">Temporarily paused (rate limited)</p>
                <ul className="list-disc pl-5 text-xs">{status.data!.cooling.map((c) => <li key={c.id}>{c.id} — {c.secondsLeft}s</li>)}</ul>
              </div>
            )}
            {status.data!.recent.length > 0 && (
              <details>
                <summary className="cursor-pointer text-muted">Recent AI calls</summary>
                <table className="mt-2 w-full text-xs">
                  <tbody>
                    {status.data!.recent.slice(0, 12).map((r, i) => (
                      <tr key={i} className="border-t border-line">
                        <td className="py-1 pr-2 text-muted">{new Date(r.at).toLocaleTimeString()}</td>
                        <td className="pr-2">{r.model}</td>
                        <td className="pr-2">key {r.key}</td>
                        <td className={`pr-2 ${r.status === "ok" ? "text-good" : "text-bad"}`}>{r.status}</td>
                        <td className="pr-2 tabular-nums">{r.ms} ms</td>
                        <td className="text-muted">{r.purpose}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </div>
        )}
      </Card>

      <Card className="border-bad/30 p-6">
        <h2 className="font-semibold text-bad">Danger zone</h2>
        <p className="mt-1 text-sm text-muted">Delete all attempts, recordings, your profile and coach history. Generated tests are kept.</p>
        <Button className="mt-3" variant="danger" size="sm" onClick={async () => { if (confirm("Delete ALL progress? This cannot be undone.")) { await api("/api/status", { method: "POST", json: { reset: true, keepTests: true } }); router.push("/"); } }}>
          Reset all progress
        </Button>
      </Card>
    </div>
  );
}
