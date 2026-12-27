"use client";

import { Button } from "@/components/ui/button";
import type { Market } from "@/lib/types";
import type { SpatialOverlay } from "./useSpatialChrome";

export function SpatialToolbar({
  overlay,
  onOverlay,
  onReset,
  showOverlay = true,
}: {
  overlay?: SpatialOverlay;
  onOverlay?: (overlay: SpatialOverlay) => void;
  onReset: () => void;
  showOverlay?: boolean;
}) {
  return (
    <div className="spatial-toolbar">
      <p className="spatial-note">Published incidents by market. Empty coded fields stay empty.</p>
      <div className="spatial-toggles" role="group" aria-label={showOverlay ? "Spatial overlay" : "Map view"}>
        {showOverlay && overlay && onOverlay
          ? (["activity", "severity", "sector"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={overlay === value ? "default" : "outline"}
                aria-pressed={overlay === value}
                onClick={() => onOverlay(value)}
              >
                {value}
              </Button>
            ))
          : null}
        <Button type="button" size="sm" variant="ghost" onClick={onReset}>
          Reset view
        </Button>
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
          <Button
            type="button"
            size="xs"
            variant={selectedMarket === market.code ? "default" : "outline"}
            aria-pressed={selectedMarket === market.code}
            onClick={() => onSelect(market.code)}
          >
            {market.code} {counts.get(market.code) ?? 0}
          </Button>
        </li>
      ))}
    </ul>
  );
}
