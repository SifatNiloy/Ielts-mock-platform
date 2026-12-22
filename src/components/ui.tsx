"use client";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { CountUp } from "./CountUp";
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
    <div className={clsx("rise min-w-0 rounded-md border border-line bg-surface", interactive && "lift cursor-pointer", className)} {...rest}>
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
        "group/btn inline-flex items-center justify-center gap-2 rounded-[5px] font-semibold transition-[background-color,border-color,color,opacity,box-shadow,transform] duration-200 enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "px-3 py-1.5 text-[13px]",
        size === "md" && "px-4 py-2 text-sm",
        size === "lg" && "px-6 py-2.5 text-[15px]",
        variant === "primary" && "bg-brand text-white enabled:hover:bg-brand-600 enabled:hover:shadow-[0_6px_16px_-8px_rgba(23,63,115,0.6)]",
        variant === "secondary" && "border border-line-strong bg-surface text-ink enabled:hover:border-brand enabled:hover:bg-brand-50/60 enabled:hover:text-brand",
        variant === "ghost" && "text-muted hover:bg-bg hover:text-ink",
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
        "inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 text-xs font-semibold",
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

const PILL_SIZE = {
  sm: "min-w-10 px-1.5 py-0.5 text-sm",
  md: "min-w-12 px-2 py-1 text-base",
  lg: "min-w-16 px-3 py-1.5 text-xl",
  xl: "min-w-24 px-4 py-2 text-4xl",
} as const;

/** A band score in a bordered box, like a test report form. The colour shows the level at a glance. `count` makes the number count up when it appears. */
export function BandPill({ band, size = "md", count, delay }: { band: number | null | undefined; size?: "sm" | "md" | "lg" | "xl"; count?: boolean; delay?: number }) {
  const tone =
    band == null
      ? "border-line-strong text-faint"
      : band >= 7.5
        ? "border-good bg-good-bg text-good"
        : band >= 6
          ? "border-brand bg-brand-50 text-brand"
          : band >= 5
            ? "border-warn bg-warn-bg text-warn"
            : "border-bad bg-bad-bg text-bad";
  return (
    <span className={clsx("pop inline-flex items-center justify-center rounded-[3px] border-[1.5px] font-bold tabular-nums", tone, PILL_SIZE[size])} style={delay ? { animationDelay: `${delay}ms` } : undefined}>
      {count && band != null ? <CountUp value={band} decimals={1} delay={delay} /> : bandLabel(band)}
    </span>
  );
}

/** Band when there is one; otherwise the raw score (practice drills are too short for an official band). */
export function ScorePill({ band, raw, total, size = "sm", count, delay }: { band: number | null | undefined; raw?: number; total?: number; size?: "sm" | "md" | "lg"; count?: boolean; delay?: number }) {
  if (band != null || raw == null || !total) return <BandPill band={band} size={size} count={count} delay={delay} />;
  return (
    <span title="Practice score (no official band for a short drill)" className={clsx("pop inline-flex items-center justify-center rounded-[3px] border-[1.5px] border-line-strong font-bold tabular-nums text-ink", PILL_SIZE[size])}>
      {raw}/{total}
    </span>
  );
}

export function ProgressBar({ value, max = 100, color = "var(--color-brand)", className, delay }: { value: number; max?: number; color?: string; className?: string; delay?: number }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={clsx("h-1.5 w-full overflow-hidden rounded-sm bg-line", className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="bar-grow h-full rounded-sm transition-[width] duration-700 ease-out" style={{ width: `${pct}%`, background: color, animationDelay: delay ? `${delay}ms` : undefined }} />
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
      <div>
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">{eyebrow}</p>}
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

/** Technical `details` are intentionally not shown to students (they are logged on the server). */
export function ErrorBox({ error }: { error: string; details?: string[] }) {
  return (
    <div role="alert" className="scale-in rounded-[4px] border border-bad/30 border-l-4 border-l-bad bg-bad-bg px-4 py-3 text-sm text-bad">
      <p className="font-medium">{error}</p>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-[5px] border border-line-strong bg-surface px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20";

/**
 * Positions a sliding indicator (an element with the `ind` class) under the child marked data-active="true".
 * The indicator is moved by writing its style directly, so it glides between tabs without re-rendering.
 */
export function useIndicator<T extends HTMLElement>(key: unknown) {
  const box = useRef<T>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const b = bar.current;
    if (!el || !b) return;
    const place = () => {
      const active = el.querySelector<HTMLElement>("[data-active='true']");
      if (!active) {
        b.style.opacity = "0";
        return;
      }
      b.style.opacity = "1";
      b.style.width = `${active.offsetWidth}px`;
      b.style.transform = `translateX(${active.offsetLeft}px)`;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    for (const c of Array.from(el.children)) ro.observe(c);
    // Glide only after the first placement, so it does not slide in from the left on page load.
    const id = requestAnimationFrame(() => b.classList.add("ind-ready"));
    return () => {
      ro.disconnect();
      cancelAnimationFrame(id);
    };
  }, [key]);
  return { box, bar };
}

type TabItem<V extends string> = { value: V; label: ReactNode };

/** Tabs with an indicator that slides to the chosen one. "line" = underline tabs, "pill" = segmented buttons. */
export function Tabs<V extends string>({
  items,
  value,
  onChange,
  variant = "line",
  label,
  className,
}: {
  items: TabItem<V>[];
  value: V;
  onChange: (v: V) => void;
  variant?: "line" | "pill";
  label: string;
  className?: string;
}) {
  const { box, bar } = useIndicator<HTMLDivElement>(value);
  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      className={clsx(
        "relative",
        variant === "line" ? "flex gap-1 border-b border-line" : "inline-flex rounded-md border border-line-strong bg-surface p-1",
        className,
      )}
    >
      <span ref={bar} className={clsx("ind", variant === "line" ? "ind-line" : "ind-pill")} aria-hidden />
      {items.map((it) => {
        const on = it.value === value;
        return (
          <button
            key={it.value}
            type="button"
            data-active={on}
            aria-pressed={on}
            onClick={() => onChange(it.value)}
            className={clsx(
              "relative z-10 flex items-center gap-2 text-sm font-medium transition-colors duration-200",
              variant === "line" ? "rounded-t-[4px] px-4 py-2 capitalize hover:bg-bg/70" : "rounded-[4px] px-4 py-1.5",
              on ? (variant === "line" ? "text-brand" : "text-white") : "text-muted hover:text-ink",
            )}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}
