"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { CONTROL_CATEGORIES, UNCLASSIFIED_CONTROL, controlCategoryLabel } from "@/lib/controlCategories";
import type { FilterState } from "@/lib/types";

type Facets = {
  markets: string[];
  sectors: string[];
  eventTypes: string[];
  severities: string[];
  controlCategories: string[];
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
  onToggle: (key: "eventTypes" | "severities" | "controlCategories", value: string) => void;
  onClear: () => void;
}) {
  const controlValues = [
    ...CONTROL_CATEGORIES.map((row) => row.id).filter((id) => facets.controlCategories.includes(id)),
    ...(facets.controlCategories.includes(UNCLASSIFIED_CONTROL) ? [UNCLASSIFIED_CONTROL] : []),
  ];

  return (
    <aside className={`filter-rail${open ? " is-open" : ""}`} aria-label="Cross filters">
      <ScrollArea className="h-full">
        <h2>More filters</h2>
        <label className="filter-group">
          <h3>Search</h3>
          <Input
            value={filters.query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Name, market, source"
          />
        </label>
        <FacetGroup
          title="Control category"
          values={controlValues}
          selected={filters.controlCategories}
          labelFor={controlCategoryLabel}
          onToggle={(value) => onToggle("controlCategories", value)}
        />
        <Separator className="my-3" />
        <FacetGroup
          title="Event type"
          values={facets.eventTypes}
          selected={filters.eventTypes}
          onToggle={(value) => onToggle("eventTypes", value)}
        />
        <Separator className="my-3" />
        <FacetGroup
          title="Severity"
          values={facets.severities}
          selected={filters.severities}
          onToggle={(value) => onToggle("severities", value)}
        />
        <Button type="button" variant="outline" className="mt-2" onClick={onClear}>
          Reset all filters
        </Button>
      </ScrollArea>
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
          <Button
            key={value}
            type="button"
            size="sm"
            variant={selected.includes(value) ? "default" : "outline"}
            aria-pressed={selected.includes(value)}
            className="chip"
            onClick={() => onToggle(value)}
          >
            {labelFor ? labelFor(value) : value}
          </Button>
        ))}
        {!values.length && <Badge variant="outline">None recorded</Badge>}
      </div>
    </div>
  );
}
