"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { WebGLRenderer } from "three";
import { visibleMarkets } from "@/lib/region";
import type { SpatialSurface, VizProps } from "@/lib/types";
import { canUseWebGL, tryCreateWebGLRenderer } from "@/lib/webgl";
import { CountLegend } from "./CountLegend";
import { GlobeErrorBoundary } from "./GlobeErrorBoundary";
import { GlobeFallback } from "./GlobeFallback";
import { SpatialMarketList, SpatialToolbar } from "./SpatialChrome";
import { useSpatialIncidents } from "./shell-bridge";
import { useSpatialChrome } from "./useSpatialChrome";
import { SpatialSkeleton } from "@/components/motion/HydrationSkeleton";
import "./spatial.css";

const GlobeCanvas = dynamic(() => import("./GlobeCanvas"), {
  ssr: false,
  loading: () => <SpatialSkeleton label="Loading globe…" />,
});

function globeWebGLReady() {
  return canUseWebGL({
    createRenderer: (canvas) => {
      const renderer = tryCreateWebGLRenderer(
        () => new WebGLRenderer({ canvas: canvas as HTMLCanvasElement, failIfMajorPerformanceCaveat: false }),
      );
      if (!renderer) throw new Error("WebGLRenderer unavailable");
      return renderer;
    },
  });
}

export function GlobeView({
  data,
  filters,
  onSelect,
  timeMs,
  playing,
  surface = "both",
  onSurface,
  onWebGLFail,
}: VizProps & {
  surface?: SpatialSurface;
  onSurface?: (surface: SpatialSurface) => void;
  onWebGLFail?: () => void;
}) {
  const chrome = useSpatialChrome();
  const spatial = useSpatialIncidents(data, filters, timeMs, playing);
  const incidents = spatial.incidents;
  const markets = useMemo(() => visibleMarkets(data.markets, filters), [data.markets, filters.region]);
  const counts = useMemo(() => {
    const next = new Map<string, number>();
    for (const incident of incidents) {
      for (const market of incident.markets) next.set(market, (next.get(market) ?? 0) + 1);
    }
    return next;
  }, [incidents]);
  const selectedMarket = (filters.location[0] || filters.markets[0]) ?? null;
  const focusMarket =
    (filters.location.length === 1 ? filters.location[0] : null) ||
    (filters.markets.length === 1 ? filters.markets[0] : null);
  const [webgl, setWebgl] = useState<"pending" | "ok" | "failed">("pending");

  useEffect(() => {
    chrome.bumpFocus();
  }, [chrome.bumpFocus, filters.region]);

  useEffect(() => {
    setWebgl(globeWebGLReady() ? "ok" : "failed");
  }, []);

  useEffect(() => {
    if (webgl === "failed") onWebGLFail?.();
  }, [onWebGLFail, webgl]);

  function openHotspot(code: string) {
    onSelect({ kind: "market", id: code });
    chrome.bumpFocus();
  }

  function handleGlobeFail() {
    setWebgl("failed");
    onWebGLFail?.();
  }

  const switchToMap = onSurface ? () => onSurface("map") : undefined;
  const fallback = <GlobeFallback onSwitchToMap={switchToMap} />;

  return (
    <section
      className="spatial-root spatial-focal"
      aria-label="Threat globe"
      data-time-ms={timeMs}
      data-playing={playing ? "true" : "false"}
      data-as-of={spatial.clock.asOf}
      data-playback-date={spatial.clock.playbackDate}
      data-from={spatial.clock.from}
      data-to={spatial.clock.to}
      data-webgl={webgl}
    >
      <SpatialToolbar onReset={chrome.bumpFocus} surface={surface} onSurface={onSurface} />
      <div className="spatial-stage">
        {webgl === "ok" ? (
          <GlobeErrorBoundary fallback={fallback} onError={handleGlobeFail}>
            <GlobeCanvas
              incidents={incidents}
              markets={markets}
              theme={chrome.theme}
              reducedMotion={chrome.reducedMotion}
              selectedMarket={focusMarket}
              focusNonce={chrome.focusNonce}
              timeMs={timeMs}
              onInitFail={handleGlobeFail}
              onSelectIncident={(id) => {
                onSelect({ kind: "incident", id });
                chrome.bumpFocus();
              }}
              onSelectMarket={openHotspot}
            />
          </GlobeErrorBoundary>
        ) : webgl === "failed" ? (
          fallback
        ) : (
          <SpatialSkeleton label="Loading globe…" />
        )}
        {webgl === "ok" ? <CountLegend theme={chrome.theme} /> : null}
      </div>
      <div className="spatial-footer">
        <p className="spatial-status">
          {incidents.length} incidents
          {spatial.clock.from ? ` from ${spatial.clock.from}` : ""}
          {spatial.clock.playhead ? ` through ${spatial.clock.playhead}` : " in the current window"}.
          Click a hotspot or incident mark to open the evidence drawer.
        </p>
        <SpatialMarketList
          markets={markets}
          counts={counts}
          selectedMarket={selectedMarket}
          onSelect={(code) => {
            onSelect({ kind: "market", id: code });
            chrome.bumpFocus();
          }}
        />
      </div>
    </section>
  );
}
