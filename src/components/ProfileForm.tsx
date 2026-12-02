"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import type { Module, Profile } from "@/lib/types";
import { Button, ErrorBox, Field, inputCls } from "./ui";

const TARGETS = [5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];
const LEVELS = ["Beginner (A2)", "Intermediate (B1)", "Upper-intermediate (B2)", "Advanced (C1)", "I don't know"];

export function ProfileForm({ initial, onSaved, submitLabel = "Save" }: { initial?: Profile | null; onSaved: (p: Profile) => void; submitLabel?: string }) {
  const [f, setF] = useState({
    name: initial?.name ?? "",
    module: (initial?.module ?? "academic") as Module,
    targetBand: initial?.targetBand ?? 7,
    examDate: initial?.examDate ?? "",
    destination: initial?.destination ?? "",
    currentLevel: initial?.currentLevel ?? LEVELS[2],
    dailyMinutes: initial?.dailyMinutes ?? 60,
    nativeLanguage: initial?.nativeLanguage ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          const { profile } = await api<{ profile: Profile }>("/api/profile", { method: "PUT", json: { ...f, name: f.name.trim() || "Student", examDate: f.examDate || undefined } });
          onSaved(profile);
        } catch (e) {
          setErr(e as ApiError);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name">
          <input className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Amina" autoComplete="given-name" />
        </Field>
        <Field label="Which test are you taking?">
          <select className={inputCls} value={f.module} onChange={(e) => set("module", e.target.value as Module)}>
            <option value="academic">IELTS Academic (university study)</option>
            <option value="general">IELTS General Training (migration / work)</option>
          </select>
        </Field>
        <Field label="Target overall band">
          <select className={inputCls} value={f.targetBand} onChange={(e) => set("targetBand", Number(e.target.value))}>
            {TARGETS.map((t) => <option key={t} value={t}>{t.toFixed(1)}</option>)}
          </select>
        </Field>
        <Field label="Exam date" hint="Optional — the coach plans backwards from it.">
          <input type="date" className={inputCls} value={f.examDate} onChange={(e) => set("examDate", e.target.value)} />
        </Field>
        <Field label="Where do you want to study?" hint="Country or university, e.g. UK, Canada, Australia.">
          <input className={inputCls} value={f.destination} onChange={(e) => set("destination", e.target.value)} />
        </Field>
        <Field label="Your current English level">
          <select className={inputCls} value={f.currentLevel} onChange={(e) => set("currentLevel", e.target.value)}>
            {LEVELS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Minutes you can study per day">
          <input type="number" min={15} max={480} step={15} className={inputCls} value={f.dailyMinutes} onChange={(e) => set("dailyMinutes", Number(e.target.value))} />
        </Field>
        <Field label="First language" hint="Helps the coach spot typical mistakes.">
          <input className={inputCls} value={f.nativeLanguage} onChange={(e) => set("nativeLanguage", e.target.value)} placeholder="e.g. Bengali, Hindi, Arabic" />
        </Field>
      </div>
      {err && <ErrorBox error={err.message} />}
      <Button type="submit" loading={busy}>{submitLabel}</Button>
    </form>
  );
}
