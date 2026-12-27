"use client";

import { applyFilters } from "@/lib/filters";
import type { VizProps } from "@/lib/types";

export function NetworkView({ data, filters, onSelect, timeMs, playing }: VizProps) {
  const incidents = applyFilters(data.incidents, filters);
  const incidentIds = new Set(incidents.map((incident) => `incident:${incident.id}`));
  const edges = data.graph.edges.filter((edge) => incidentIds.has(edge.source));
  const nodeIds = new Set(edges.flatMap((edge) => [edge.source, edge.target]));
  const nodes = data.graph.nodes.filter((node) => nodeIds.has(node.id));

  return (
    <section
      className="viz-stub"
      aria-label="Network view mount"
      data-time-ms={timeMs}
      data-playing={playing ? "true" : "false"}
    >
      <p className="muted">Relationship index for incidents, organisations, markets, and cited sources.</p>
      <p>
        {nodes.length} nodes · {edges.length} edges in the current window
      </p>
      <div className="viz-grid">
        {incidents.map((incident) => (
          <button
            key={incident.id}
            type="button"
            className="viz-cell"
            onClick={() => onSelect({ kind: "incident", id: incident.id })}
          >
            <strong>{incident.name}</strong>
            <span className="muted">{incident.eventTypes.join(", ") || "unclassified"}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
