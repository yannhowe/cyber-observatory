"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { useFinePointer, useReducedMotion } from "./useReducedMotion";

export function TiltCard({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  const ref = useRef<HTMLDivElement | null>(null);
  const enabled = fine && !reduced;

  function onMove(event: PointerEvent<HTMLDivElement>) {
    if (!enabled || !ref.current) return;
    const box = ref.current.getBoundingClientRect();
    const px = (event.clientX - box.left) / box.width;
    const py = (event.clientY - box.top) / box.height;
    ref.current.style.setProperty("--tilt-x", `${((0.5 - py) * 7).toFixed(2)}deg`);
    ref.current.style.setProperty("--tilt-y", `${((px - 0.5) * 8).toFixed(2)}deg`);
    ref.current.style.setProperty("--spot-x", `${(px * 100).toFixed(1)}%`);
    ref.current.style.setProperty("--spot-y", `${(py * 100).toFixed(1)}%`);
  }

  function onLeave() {
    if (!ref.current) return;
    ref.current.style.setProperty("--tilt-x", "0deg");
    ref.current.style.setProperty("--tilt-y", "0deg");
  }

  return (
    <div
      ref={ref}
      className={`tilt-card${enabled ? " is-live" : ""}${className ? ` ${className}` : ""}`}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </div>
  );
}
