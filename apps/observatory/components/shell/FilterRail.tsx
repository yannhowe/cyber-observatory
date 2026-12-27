"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ResetAction } from "@/components/motion/ResetAction";
import { SearchField } from "@/components/motion/SearchField";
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
  resultCount,
}: {
  open: boolean;
  filters: FilterState;
  facets: Facets;
  onQuery: (query: string) => void;
  onToggle: (key: "eventTypes" | "severities" | "controlCategories", value: string) => void;
  onClear: () => void;
  resultCount: number;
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
          <SearchField
            value={filters.query}
            onChange={onQuery}
            placeholder="Name, market, source"
            ariaLabel="Search incidents"
            invalid={Boolean(filters.query.trim()) && resultCount === 0}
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
        <ResetAction className="mt-2" onReset={onClear} />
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
