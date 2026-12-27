"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Incident } from "@/lib/types";
import { formatDate } from "@/lib/format";

export const TICKER_INTERVAL_MS = 1000;
export const TICKER_SLIDE_MS = 250;
export const TICKER_HOLD_MS = TICKER_INTERVAL_MS - TICKER_SLIDE_MS;

export function ActivityTicker({
  incidents,
  onSelect,
}: {
  incidents: Incident[];
  onSelect: (incident: Incident) => void;
}) {
  const items = useMemo(
    () => [...incidents].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [incidents],
  );
  const itemKey = items.map((item) => item.id).join("|");
  const laneRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLButtonElement>(null);
  const remainingHoldRef = useRef(TICKER_HOLD_MS);
  const [index, setIndex] = useState(0);
  const [stepPx, setStepPx] = useState(0);
  const [sliding, setSliding] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const paused = hovered || focused || pressed;
  const current = items[index] ?? items[0];
  const next = items.length > 1 ? items[(index + 1) % items.length] : null;

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReduceMotion(motion.matches);
    syncMotion();
    motion.addEventListener("change", syncMotion);
    return () => motion.removeEventListener("change", syncMotion);
  }, []);

  useEffect(() => {
    setIndex(0);
    setSliding(false);
    remainingHoldRef.current = TICKER_HOLD_MS;
  }, [itemKey]);

  useEffect(() => {
    const node = currentRef.current;
    if (!node) return;
    const measure = () => setStepPx(node.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [current?.id, itemKey]);

  useEffect(() => {
    if (reduceMotion || paused || sliding || items.length < 2) return;
    const started = performance.now();
    let completed = false;
    const timeout = window.setTimeout(() => {
      completed = true;
      remainingHoldRef.current = TICKER_HOLD_MS;
      setSliding(true);
    }, remainingHoldRef.current);
    return () => {
      window.clearTimeout(timeout);
      if (!completed) {
        remainingHoldRef.current = Math.max(0, remainingHoldRef.current - (performance.now() - started));
      }
    };
  }, [reduceMotion, paused, sliding, items.length, index]);

  useEffect(() => {
    if (!sliding || reduceMotion) return;
    const lane = laneRef.current;
    const distance = currentRef.current?.offsetHeight ?? stepPx;
    if (!lane || distance <= 0) {
      remainingHoldRef.current = TICKER_HOLD_MS;
      setIndex((currentIndex) => (currentIndex + 1) % Math.max(items.length, 1));
      setSliding(false);
      return;
    }

    const animation = lane.animate(
      [{ transform: "translateY(0)" }, { transform: `translateY(-${distance}px)` }],
      { duration: TICKER_SLIDE_MS, easing: "ease-out", fill: "forwards" },
    );
    if (paused) animation.pause();

    let finished = false;
    animation.onfinish = () => {
      if (finished) return;
      finished = true;
      animation.cancel();
      lane.style.transform = "translateY(0)";
      remainingHoldRef.current = TICKER_HOLD_MS;
      setIndex((currentIndex) => (currentIndex + 1) % items.length);
      setSliding(false);
    };

    return () => {
      animation.onfinish = null;
      if (!finished) animation.cancel();
      lane.style.transform = "translateY(0)";
    };
    // Pause is handled by the effect below so a hover does not restart the slide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sliding, reduceMotion, items.length]);

  useEffect(() => {
    const lane = laneRef.current;
    if (!lane || !sliding) return;
    const animation = lane.getAnimations()[0];
    if (!animation) return;
    if (paused) animation.pause();
    else animation.play();
  }, [paused, sliding]);

  if (!items.length) {
    return (
      <div className="ticker" role="status">
        <span className="ticker-label">Verified</span>
        <p className="muted">No verified incidents in the current window.</p>
      </div>
    );
  }

  const showNext = Boolean(next) && !reduceMotion;

  return (
    <div
      className={`ticker${paused ? " is-paused" : ""}${reduceMotion ? " is-static" : ""}`}
      aria-label="Verified incident activity"
      data-hold-ms={TICKER_HOLD_MS}
      data-interval-ms={TICKER_INTERVAL_MS}
      data-slide-ms={TICKER_SLIDE_MS}
      data-paused={paused ? "true" : "false"}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
        setPressed(false);
      }}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
        }
      }}
    >
      <span className="ticker-label">Verified</span>
      <div className="ticker-track" style={stepPx ? { height: stepPx } : undefined}>
        <div ref={laneRef} className="ticker-lane">
          <TickerHeadline incident={current} buttonRef={currentRef} onSelect={onSelect} />
          {showNext && next ? <TickerHeadline incident={next} onSelect={onSelect} inert /> : null}
        </div>
      </div>
    </div>
  );
}

function TickerHeadline({
  incident,
  onSelect,
  buttonRef,
  inert = false,
}: {
  incident: Incident;
  onSelect: (incident: Incident) => void;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  inert?: boolean;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="ticker-item"
      tabIndex={inert ? -1 : 0}
      aria-hidden={inert || undefined}
      onClick={() => onSelect(incident)}
    >
      <strong>{incident.incidentCode} · {incident.name}</strong>
      <span>
        {incident.markets.join(", ")} · {formatDate(incident.occurredAt)}
      </span>
    </button>
  );
}
