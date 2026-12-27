"use client";

import type { FilterState, Market } from "@/lib/types";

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
  markets,
  onQuery,
  onToggle,
  onClear,
}: {
  open: boolean;
  filters: FilterState;
  facets: Facets;
  markets: Market[];
  onQuery: (query: string) => void;
  onToggle: (key: keyof Omit<FilterState, "query">, value: string) => void;
  onClear: () => void;
}) {
  const names = new Map(markets.map((market) => [market.code, market.name]));

  return (
    <aside className={`filter-rail${open ? " is-open" : ""}`} aria-label="Cross filters">
      <h2>Filters</h2>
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
        title="Market"
        values={facets.markets}
        selected={filters.markets}
        labelFor={(value) => names.get(value) ?? value}
        onToggle={(value) => onToggle("markets", value)}
      />
      <FacetGroup
        title="Sector"
        values={facets.sectors}
        selected={filters.sectors}
        onToggle={(value) => onToggle("sectors", value)}
      />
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
