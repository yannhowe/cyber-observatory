"use client";

import type { Incident } from "@/lib/types";
import { formatDate } from "@/lib/format";

export function ActivityTicker({
  incidents,
  onSelect,
}: {
  incidents: Incident[];
  onSelect: (incident: Incident) => void;
}) {
  const items = [...incidents].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  if (!items.length) {
    return (
      <div className="ticker" role="status">
        <span className="ticker-label">Verified</span>
        <p className="muted">No verified incidents in the current window.</p>
      </div>
    );
  }

  return (
    <div className="ticker" aria-label="Verified incident activity">
      <span className="ticker-label">Verified</span>
      <div className="ticker-track">
        <div className="ticker-lane">
          {items.concat(items).map((incident, index) => (
            <button
              key={`${incident.id}-${index}`}
              type="button"
              className={`ticker-item${index >= items.length ? " ticker-item-dup" : ""}`}
              onClick={() => onSelect(incident)}
            >
              <strong>{incident.incidentCode} · {incident.name}</strong>
              <span>
                {incident.markets.join(", ")} · {formatDate(incident.occurredAt)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
