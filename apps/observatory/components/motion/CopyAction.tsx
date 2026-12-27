"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMotion } from "./MotionProvider";
import { SpringCheck } from "./SpringCheck";

export function CopyAction({
  value,
  idleLabel,
  doneLabel,
  confetti = false,
}: {
  value: string;
  idleLabel: string;
  doneLabel: string;
  confetti?: boolean;
}) {
  const { toast, burst, reducedMotion } = useMotion();
  const [copied, setCopied] = useState(false);

  return (
    <Button
      type="button"
      variant="outline"
      className={`copy-action${copied ? " is-copied" : ""}`}
      onClick={async (event) => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        toast(doneLabel);
        if (confetti) burst(event.clientX, event.clientY);
        window.setTimeout(() => setCopied(false), reducedMotion ? 1200 : 1800);
      }}
    >
      <span className="icon-swap" aria-hidden="true">
        {copied ? <Check data-icon="inline-start" /> : <Link2 data-icon="inline-start" />}
      </span>
      <span className="text-swap">{copied ? doneLabel : idleLabel}</span>
      {copied && <SpringCheck active />}
    </Button>
  );
}
