"use client";

import { useState, type ReactNode } from "react";
import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMotion } from "./MotionProvider";
import { SpringCheck } from "./SpringCheck";

export function ResetAction({
  onReset,
  className,
  children = "Reset all filters",
}: {
  onReset: () => void;
  className?: string;
  children?: ReactNode;
}) {
  const { reducedMotion } = useMotion();
  const [done, setDone] = useState(false);

  return (
    <Button
      type="button"
      variant="outline"
      className={`reset-action${done ? " is-done" : ""}${className ? ` ${className}` : ""}`}
      onClick={() => {
        onReset();
        setDone(true);
        window.setTimeout(() => setDone(false), reducedMotion ? 1100 : 1600);
      }}
    >
      <span className="icon-swap" aria-hidden="true">
        {done ? <Check data-icon="inline-start" /> : <RotateCcw data-icon="inline-start" />}
      </span>
      <span className="text-swap">{done ? "Filters reset" : children}</span>
      {done && <SpringCheck active />}
    </Button>
  );
}
