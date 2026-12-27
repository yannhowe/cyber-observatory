"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo } from "react";
import { visibleMarkets } from "@/lib/region";
import type { VizProps } from "@/lib/types";
import { SpatialMarketList, SpatialToolbar } from "./SpatialChrome";
import { latestIncident, useSpatialIncidents } from "./shell-bridge";
import { useSpatialChrome } from "./useSpatialChrome";
import "./spatial.css";

const GlobeCanvas = dynamic(() => import("./GlobeCanvas"), {
  ssr: false,
  loading: () => <div className="spatial-fallback">Loading globe…</div>,
});

export function GlobeView({ data, filters, onSelect, timeMs, playing }: VizProps) {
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
  const windowEnd = data.incidents.map((incident) => incident.occurredAt).filter(Boolean).sort().at(-1) ?? "";
  const midPlayback = playing || Boolean(spatial.clock.playhead && windowEnd && spatial.clock.playhead < windowEnd);
  const focusMarket =
    (filters.location.length === 1 ? filters.location[0] : null) ||
    (filters.markets.length === 1 ? filters.markets[0] : null) ||
    (midPlayback ? latestIncident(incidents)?.markets[0] ?? null : null);

  useEffect(() => {
    chrome.bumpFocus();
  }, [chrome.bumpFocus, spatial.clock.playhead, spatial.clock.timeMs, playing, filters.region]);

  function openHotspot(code: string) {
    const incident = latestIncident(incidents, code);
    if (incident) onSelect({ kind: "incident", id: incident.id });
    else onSelect({ kind: "market", id: code });
    chrome.bumpFocus();
  }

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
    >
      <SpatialToolbar overlay={chrome.overlay} onOverlay={chrome.setOverlay} onReset={chrome.bumpFocus} />
      <div className="spatial-stage">
        <GlobeCanvas
          incidents={incidents}
          markets={markets}
          overlay={chrome.overlay}
          theme={chrome.theme}
          reducedMotion={chrome.reducedMotion}
          selectedMarket={focusMarket}
          focusNonce={chrome.focusNonce}
          playing={playing}
          region={filters.region}
          onSelectIncident={(id) => {
            onSelect({ kind: "incident", id });
            chrome.bumpFocus();
          }}
          onSelectMarket={openHotspot}
        />
      </div>
      <div className="spatial-footer">
        <p className="spatial-status">
          {incidents.length} incidents
          {spatial.clock.playhead ? ` through ${spatial.clock.playhead}` : " in the current window"}
          {playing ? " · playing" : ""}.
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

export default GlobeView;
