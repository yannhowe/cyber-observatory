"use client";

import type { FilterState } from "@/lib/types";

type Facets = {
  markets: string[];
  sectors: string[];
  eventTypes: string[];
  severities: string[];
  confidences: string[];
};

export function FilterRail({
  open,
  filters,
  facets,
  onQuery,
  onToggle,
  onClear,
}: {
  open: boolean;
  filters: FilterState;
  facets: Facets;
  onQuery: (query: string) => void;
  onToggle: (key: "eventTypes" | "severities" | "confidences", value: string) => void;
  onClear: () => void;
}) {
  return (
    <aside className={`filter-rail${open ? " is-open" : ""}`} aria-label="Cross filters">
      <h2>More filters</h2>
      <label className="filter-group">
        <h3>Search</h3>
        <input
          className="search-field"
          value={filters.query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Name, market, source"
        />
      </label>
      <FacetGroup
        title="Event type"
        values={facets.eventTypes}
        selected={filters.eventTypes}
        onToggle={(value) => onToggle("eventTypes", value)}
      />
      <FacetGroup
        title="Severity"
        values={facets.severities}
        selected={filters.severities}
        onToggle={(value) => onToggle("severities", value)}
      />
      <FacetGroup
        title="Confidence"
        values={facets.confidences}
        selected={filters.confidences}
        onToggle={(value) => onToggle("confidences", value)}
      />
      <button type="button" className="ghost-btn" onClick={onClear}>
        Clear filters
      </button>
    </aside>
  );
}

function FacetGroup({
  title,
  values,
  selected,
  onToggle,
  labelFor,
}: {
  title: string;
  values: string[];
  selected: string[];
  onToggle: (value: string) => void;
  labelFor?: (value: string) => string;
}) {
  return (
    <div className="filter-group">
      <h3>{title}</h3>
      <div className="chip-row">
        {values.map((value) => (
          <button
            key={value}
            type="button"
            className="chip"
            aria-pressed={selected.includes(value)}
            onClick={() => onToggle(value)}
          >
            {labelFor ? labelFor(value) : value}
          </button>
        ))}
      </div>
    </div>
  );
}
