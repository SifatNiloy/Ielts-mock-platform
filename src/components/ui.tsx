"use client";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Skill } from "@/lib/types";
import { bandLabel } from "@/lib/bands";

export const SKILL_COLOR: Record<Skill, string> = {
  listening: "var(--color-listening)",
  reading: "var(--color-reading)",
  writing: "var(--color-writing)",
  speaking: "var(--color-speaking)",
};

export function Card({ className, children, interactive, ...rest }: { className?: string; children: ReactNode; interactive?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx("rise rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(18,24,38,0.04)]", interactive && "lift cursor-pointer", className)} {...rest}>
      {children}
    </div>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
};

export function Button({ variant = "primary", size = "md", loading, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button
      disabled={disabled || loading}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-[background-color,transform,box-shadow,opacity] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
        variant === "primary" && "hover:shadow-[0_6px_16px_-6px_rgba(61,63,209,0.55)]",
        size === "sm" && "px-3 py-1.5 text-sm",
        size === "md" && "px-4 py-2.5 text-sm",
        size === "lg" && "px-6 py-3 text-base",
        variant === "primary" && "bg-brand text-white hover:bg-brand-600",
        variant === "secondary" && "border border-line-strong bg-surface text-ink hover:bg-brand-50",
        variant === "ghost" && "text-muted hover:bg-brand-50 hover:text-ink",
        variant === "danger" && "bg-bad text-white hover:opacity-90",
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-muted" role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton", className)} aria-hidden />;
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "good" | "bad" | "warn" | "brand"; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        tone === "neutral" && "bg-bg text-muted ring-1 ring-line",
        tone === "good" && "bg-good-bg text-good",
        tone === "bad" && "bg-bad-bg text-bad",
        tone === "warn" && "bg-warn-bg text-warn",
        tone === "brand" && "bg-brand-50 text-brand",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SkillDot({ skill }: { skill: Skill }) {
  return <span className="inline-block size-2.5 rounded-full" style={{ background: SKILL_COLOR[skill] }} aria-hidden />;
}

export function BandPill({ band, size = "md" }: { band: number | null | undefined; size?: "sm" | "md" | "lg" | "xl" }) {
  const tone =
    band == null ? "bg-bg text-faint ring-1 ring-line" : band >= 7.5 ? "bg-good text-white" : band >= 6 ? "bg-brand text-white" : band >= 5 ? "bg-warn text-white" : "bg-bad text-white";
  return (
    <span
      className={clsx(
        "pop inline-flex items-center justify-center rounded-xl font-semibold tabular-nums",
        tone,
        size === "sm" && "min-w-9 px-2 py-0.5 text-sm",
        size === "md" && "min-w-11 px-2.5 py-1 text-base",
        size === "lg" && "min-w-14 px-3 py-1.5 text-xl",
        size === "xl" && "min-w-20 px-4 py-2.5 text-4xl",
      )}
    >
      {bandLabel(band)}
    </span>
  );
}

/** Band when there is one; otherwise the raw score (practice drills are too short for an official band). */
export function ScorePill({ band, raw, total, size = "sm" }: { band: number | null | undefined; raw?: number; total?: number; size?: "sm" | "md" | "lg" }) {
  if (band != null || raw == null || !total) return <BandPill band={band} size={size} />;
  return (
    <span
      title="Practice score (no official band for a short drill)"
      className={clsx(
        "pop inline-flex items-center justify-center rounded-xl bg-bg font-semibold tabular-nums text-ink ring-1 ring-line-strong",
        size === "sm" && "min-w-9 px-2 py-0.5 text-sm",
        size === "md" && "min-w-11 px-2.5 py-1 text-base",
        size === "lg" && "min-w-14 px-3 py-1.5 text-xl",
      )}
    >
      {raw}/{total}
    </span>
  );
}

export function ProgressBar({ value, max = 100, color = "var(--color-brand)", className }: { value: number; max?: number; color?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={clsx("h-2 w-full overflow-hidden rounded-full bg-line", className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="bar-grow h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

/** Technical `details` are intentionally not shown to students (they are logged on the server). */
export function ErrorBox({ error }: { error: string; details?: string[] }) {
  return (
    <div role="alert" className="scale-in rounded-xl border border-bad/30 bg-bad-bg px-4 py-3 text-sm text-bad">
      <p className="font-medium">{error}</p>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20";
