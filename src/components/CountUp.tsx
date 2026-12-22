"use client";
import { useEffect, useRef, useState } from "react";

/** Counts a number up from 0 when it first appears, optionally after a delay in ms (respects reduced motion). */
export function CountUp({ value, decimals = 0, duration = 900, delay = 0, className }: { value: number; decimals?: number; duration?: number; delay?: number; className?: string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const start = performance.now() + delay;
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(a + (value - a) * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, delay]);
  return <span className={className}>{shown.toFixed(decimals)}</span>;
}
