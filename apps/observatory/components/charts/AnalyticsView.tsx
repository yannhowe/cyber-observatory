"use client";

import { applyFilters } from "@/lib/filters";
import { formatDate } from "@/lib/format";
import type { VizProps } from "@/lib/types";

export function AnalyticsView({ data, filters, onSelect, timeMs, playing }: VizProps) {
  const incidents = applyFilters(data.incidents, filters);
  const ids = new Set(incidents.map((incident) => incident.id));
  const buckets = data.timeline.buckets
    .map((bucket) => ({
      ...bucket,
      count: bucket.incidentIds.filter((id) => ids.has(id)).length,
      incidentIds: bucket.incidentIds.filter((id) => ids.has(id)),
    }))
    .filter((bucket) => bucket.count > 0);

  return (
    <section
      className="viz-stub"
      aria-label="Analytics view mount"
      data-time-ms={timeMs}
      data-playing={playing ? "true" : "false"}
    >
      <p className="muted">Daily disclosure counts for the current window.</p>
      <div className="viz-grid">
        {buckets.map((bucket) => (
          <button
            key={bucket.date}
            type="button"
            className="viz-cell"
            onClick={() => {
              const first = bucket.incidentIds[0];
              if (first) onSelect({ kind: "incident", id: first });
            }}
          >
            <strong>{bucket.count}</strong>
            <span className="muted">{formatDate(bucket.date)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
