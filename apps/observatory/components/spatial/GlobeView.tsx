"use client";

import { applyFilters } from "@/lib/filters";
import type { VizProps } from "@/lib/types";

export function GlobeView({ data, filters, onSelect }: VizProps) {
  const incidents = applyFilters(data.incidents, filters);
  const counts = new Map<string, number>();
  for (const incident of incidents) {
    for (const market of incident.markets) {
      counts.set(market, (counts.get(market) ?? 0) + 1);
    }
  }
  const markets = data.markets.filter((market) => (counts.get(market.code) ?? 0) > 0);

  return (
    <section className="viz-stub" aria-label="Globe view mount">
      <p className="muted">Market marks for the current filter. Select a market to inspect its records.</p>
      <div className="viz-grid">
        {markets.map((market) => (
          <button
            key={market.code}
            type="button"
            className="viz-cell"
            onClick={() => onSelect({ kind: "market", id: market.code })}
          >
            <strong>{market.code}</strong>
            <span className="muted">{counts.get(market.code) ?? 0} in filter</span>
          </button>
        ))}
      </div>
    </section>
  );
}
