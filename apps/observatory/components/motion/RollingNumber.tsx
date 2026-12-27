"use client";

import { useEffect, useRef, useState } from "react";
import { formatCount } from "@/lib/metrics";
import { isSettled, springStep } from "@/lib/motion";
import { useReducedMotion } from "./useReducedMotion";

export function RollingNumber({
  value,
  className,
  compact = false,
  grouped = false,
}: {
  value: number;
  className?: string;
  compact?: boolean;
  grouped?: boolean;
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const [pop, setPop] = useState(false);
  const current = useRef(value);
  const velocity = useRef(0);
  const frame = useRef(0);

  useEffect(() => {
    setPop(true);
    const timer = window.setTimeout(() => setPop(false), reduced ? 0 : 280);
    return () => window.clearTimeout(timer);
  }, [reduced, value]);

  useEffect(() => {
    if (reduced) {
      current.current = value;
      velocity.current = 0;
      setShown(value);
      return;
    }
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const next = springStep(current.current, velocity.current, value, dt);
      current.current = next.current;
      velocity.current = next.velocity;
      if (isSettled(current.current, velocity.current, value, 0.12)) {
        current.current = value;
        velocity.current = 0;
        setShown(value);
        return;
      }
      setShown(current.current);
      frame.current = window.requestAnimationFrame(tick);
    };
    frame.current = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame.current);
  }, [reduced, value]);

  const rounded = Math.round(shown);
  const display = grouped ? formatCount(rounded) : String(rounded);
  const classes = `roll-number${pop && !reduced ? " is-pop" : ""}${className ? ` ${className}` : ""}`;
  if (compact) return <span className={classes}>{display}</span>;
  return <strong className={classes}>{display}</strong>;
}
