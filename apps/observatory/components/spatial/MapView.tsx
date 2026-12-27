"use client";

import { applyFilters } from "@/lib/filters";
import type { VizProps } from "@/lib/types";

export function MapView({ data, filters, onSelect, timeMs, playing }: VizProps) {
  const incidents = applyFilters(data.incidents, filters);
  const counts = new Map<string, number>();
  for (const incident of incidents) {
    for (const market of incident.markets) {
      counts.set(market, (counts.get(market) ?? 0) + 1);
    }
  }

  return (
    <section
      className="viz-stub"
      aria-label="Map view mount"
      data-time-ms={timeMs}
      data-playing={playing ? "true" : "false"}
    >
      <p className="muted">Regional coverage for the current window. Empty locations stay listed.</p>
      <div className="viz-grid">
        {data.markets.map((market) => (
          <button
            key={market.code}
            type="button"
            className="viz-cell"
            onClick={() => onSelect({ kind: "market", id: market.code })}
          >
            <strong>{market.name}</strong>
            <span className="muted">{counts.get(market.code) ?? 0} in window</span>
          </button>
        ))}
      </div>
    </section>
  );
}
