"use client";

import { useMemo, useState } from "react";
import type { Incident, PresetView } from "@/lib/types";

type PaletteItem = {
  id: string;
  label: string;
  hint: string;
  run: () => void;
};

export function CommandPalette({
  open,
  incidents,
  onClose,
  onView,
  onIncident,
  onClearFilters,
  onToggleTheme,
}: {
  open: boolean;
  incidents: Incident[];
  onClose: () => void;
  onView: (view: PresetView) => void;
  onIncident: (incident: Incident) => void;
  onClearFilters: () => void;
  onToggleTheme: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const items = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      { id: "view-map", label: "Observatory", hint: "View", run: () => onView("map") },
      { id: "view-overview", label: "Overview", hint: "View", run: () => onView("overview") },
      { id: "view-brief", label: "Account brief", hint: "View", run: () => onView("brief") },
      { id: "view-explorer", label: "Explorer", hint: "View", run: () => onView("explorer") },
      { id: "view-graph", label: "Graph", hint: "View", run: () => onView("graph") },
      { id: "clear", label: "Clear filters", hint: "Filter", run: onClearFilters },
      { id: "theme", label: "Toggle light and dark theme", hint: "Display", run: onToggleTheme },
      ...incidents.map((incident) => ({
        id: incident.id,
        label: incident.name,
        hint: incident.markets.join(", "),
        run: () => onIncident(incident),
      })),
    ];
    const needle = query.trim().toLowerCase();
    if (!needle) return actions;
    return actions.filter((item) => `${item.label} ${item.hint}`.toLowerCase().includes(needle));
  }, [incidents, onClearFilters, onIncident, onToggleTheme, onView, query]);

  if (!open) return null;

  return (
    <>
      <div className="palette-backdrop" onClick={onClose} />
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <input
          autoFocus
          value={query}
          placeholder="Jump to a view or incident"
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => Math.min(index + 1, items.length - 1));
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            }
            if (event.key === "Enter" && items[active]) {
              event.preventDefault();
              items[active].run();
            }
            if (event.key === "Escape") onClose();
          }}
        />
        <ul>
          {items.map((item, index) => (
            <li key={item.id}>
              <button type="button" aria-selected={index === active} onClick={item.run}>
                {item.label}
                <span className="muted"> · {item.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
