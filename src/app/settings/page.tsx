"use client";
import { CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, useProfile } from "@/lib/client";
import { Button, Card, PageHeader, Skeleton } from "@/components/ui";
import { ProfileForm } from "@/components/ProfileForm";

export default function SettingsPage() {
  const router = useRouter();
  const profile = useProfile();
  const [saved, setSaved] = useState(false);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader eyebrow="Account" title="Profile and settings" subtitle="Your goal and study details. The coach uses these to plan your practice." />
      <Card className="p-6">
        <h2 className="mb-4 font-semibold">Your profile</h2>
        {profile.loading ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : (
          <ProfileForm
            initial={profile.data?.profile}
            submitLabel="Save profile"
            onSaved={() => {
              setSaved(true);
              void profile.reload();
              setTimeout(() => setSaved(false), 2500);
            }}
          />
        )}
        {saved && (
          <p className="pop mt-3 flex items-center gap-1.5 text-sm text-good">
            <CheckCircle2 className="size-4" aria-hidden /> Saved
          </p>
        )}
      </Card>

      <Card className="border-bad/30 p-6">
        <h2 className="font-semibold text-bad">Start over</h2>
        <p className="mt-1 text-sm text-muted">Delete all your test results, recordings, profile and coach conversation. This cannot be undone.</p>
        <Button
          className="mt-3"
          variant="danger"
          size="sm"
          onClick={async () => {
            if (confirm("Delete ALL your progress? This cannot be undone.")) {
              await api("/api/status", { method: "POST", json: { reset: true, keepTests: true } });
              router.push("/");
              router.refresh();
            }
          }}
        >
          Reset all progress
        </Button>
      </Card>
    </div>
  );
}
