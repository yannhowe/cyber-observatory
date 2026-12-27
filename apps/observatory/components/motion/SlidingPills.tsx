"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { isSettled, springStep } from "@/lib/motion";
import { useReducedMotion } from "./useReducedMotion";

type Box = { x: number; y: number; w: number; h: number };

export function SlidingPills({
  activeKey,
  className,
  children,
}: {
  activeKey: string;
  className?: string;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState<Box>({ x: 0, y: 0, w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  const current = useRef<Box>({ x: 0, y: 0, w: 0, h: 0 });
  const velocity = useRef<Box>({ x: 0, y: 0, w: 0, h: 0 });
  const target = useRef<Box>({ x: 0, y: 0, w: 0, h: 0 });
  const frame = useRef(0);

  const measure = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const active =
      root.querySelector<HTMLElement>('[data-slot="tabs-trigger"][data-state="active"]') ||
      root.querySelector<HTMLElement>('[data-slot="tabs-trigger"][data-active]') ||
      root.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!active) return;
    const rootBox = root.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    const next = {
      x: activeBox.left - rootBox.left + root.scrollLeft,
      y: activeBox.top - rootBox.top + root.scrollTop,
      w: activeBox.width,
      h: activeBox.height,
    };
    target.current = next;
    if (reduced || !ready) {
      current.current = next;
      velocity.current = { x: 0, y: 0, w: 0, h: 0 };
      setBox(next);
      setReady(true);
    }
  }, [ready, reduced]);

  useLayoutEffect(() => {
    measure();
  }, [activeKey, measure]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(root);
    const mutations = new MutationObserver(() => measure());
    mutations.observe(root, { attributes: true, subtree: true, attributeFilter: ["data-state", "data-active", "aria-selected"] });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  useEffect(() => {
    if (reduced) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const axes: (keyof Box)[] = ["x", "y", "w", "h"];
      let moving = false;
      const next = { ...current.current };
      const nextVel = { ...velocity.current };
      for (const axis of axes) {
        const stepped = springStep(current.current[axis], velocity.current[axis], target.current[axis], dt, 210, 24);
        next[axis] = stepped.current;
        nextVel[axis] = stepped.velocity;
        if (!isSettled(next[axis], nextVel[axis], target.current[axis], 0.2)) moving = true;
      }
      current.current = moving ? next : { ...target.current };
      velocity.current = moving ? nextVel : { x: 0, y: 0, w: 0, h: 0 };
      setBox(current.current);
      frame.current = window.requestAnimationFrame(tick);
    };
    frame.current = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame.current);
  }, [reduced]);

  return (
    <div ref={rootRef} className={`sliding-pills${className ? ` ${className}` : ""}${reduced ? " is-reduced" : ""}`}>
      <span
        className="sliding-pill"
        aria-hidden="true"
        style={{
          transform: `translate(${box.x}px, ${box.y}px)`,
          width: box.w,
          height: box.h,
          opacity: ready ? 1 : 0,
        }}
      />
      {children}
    </div>
  );
}
