"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useReducedMotion } from "./useReducedMotion";

type Toast = { id: number; message: string };

type MotionContextValue = {
  reducedMotion: boolean;
  toast: (message: string) => void;
  burst: (x?: number, y?: number) => void;
};

const MotionContext = createContext<MotionContextValue>({
  reducedMotion: false,
  toast: () => undefined,
  burst: () => undefined,
});

export function useMotion() {
  return useContext(MotionContext);
}

export function MotionProvider({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confetti, setConfetti] = useState<{ id: number; x: number; y: number } | null>(null);

  const toast = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current.slice(-2), { id, message }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, reducedMotion ? 1400 : 2400);
  }, [reducedMotion]);

  const burst = useCallback((x?: number, y?: number) => {
    if (reducedMotion) return;
    const id = Date.now();
    setConfetti({
      id,
      x: x ?? window.innerWidth / 2,
      y: y ?? window.innerHeight / 2,
    });
    window.setTimeout(() => {
      setConfetti((current) => (current?.id === id ? null : current));
    }, 900);
  }, [reducedMotion]);

  const value = useMemo(() => ({ reducedMotion, toast, burst }), [burst, reducedMotion, toast]);

  return (
    <MotionContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className={`spring-toast${reducedMotion ? " is-reduced" : ""}`} role="status">
            {item.message}
          </div>
        ))}
      </div>
      {confetti && (
        <div className="confetti-burst" style={{ left: confetti.x, top: confetti.y }} aria-hidden="true">
          {Array.from({ length: 10 }, (_, index) => (
            <i key={index} style={{ ["--i" as string]: index }} />
          ))}
        </div>
      )}
    </MotionContext.Provider>
  );
}
