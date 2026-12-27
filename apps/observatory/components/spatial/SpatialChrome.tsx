"use client";

import type { Market } from "@/lib/types";
import type { SpatialOverlay } from "./useSpatialChrome";

export function SpatialToolbar({
  overlay,
  onOverlay,
  onReset,
}: {
  overlay: SpatialOverlay;
  onOverlay: (overlay: SpatialOverlay) => void;
  onReset: () => void;
}) {
  return (
    <div className="spatial-toolbar">
      <p className="spatial-note">Published incidents by market. Empty coded fields stay empty.</p>
      <div className="spatial-toggles" role="group" aria-label="Spatial overlay">
        {(["activity", "severity", "sector"] as const).map((value) => (
          <button key={value} type="button" aria-pressed={overlay === value} onClick={() => onOverlay(value)}>
            {value}
          </button>
        ))}
        <button type="button" onClick={onReset}>
          Reset view
        </button>
      </div>
    </div>
  );
}

export function SpatialMarketList({
  markets,
  counts,
  selectedMarket,
  onSelect,
}: {
  markets: Market[];
  counts: Map<string, number>;
  selectedMarket: string | null;
  onSelect: (code: string) => void;
}) {
  return (
    <ul className="spatial-market-list" aria-label="Markets">
      {markets.map((market) => (
        <li key={market.code}>
          <button type="button" aria-pressed={selectedMarket === market.code} onClick={() => onSelect(market.code)}>
            {market.code} {counts.get(market.code) ?? 0}
          </button>
        </li>
      ))}
    </ul>
  );
}
