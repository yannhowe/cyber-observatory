"use client";

import { Filter } from "lucide-react";
import { ResetAction } from "@/components/motion/ResetAction";
import { SearchField } from "@/components/motion/SearchField";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Market } from "@/lib/types";
import { FilterCombobox } from "./FilterCombobox";

export function GlobalFilters({
  industries,
  markets,
  selectedIndustry,
  selectedLocation,
  query,
  resultCount,
  moreFiltersOpen,
  moreFiltersCount,
  onIndustry,
  onLocation,
  onQuery,
  onToggleMoreFilters,
  onReset,
}: {
  industries: string[];
  markets: Market[];
  selectedIndustry: string;
  selectedLocation: string;
  query: string;
  resultCount: number;
  moreFiltersOpen: boolean;
  moreFiltersCount: number;
  onIndustry: (value: string) => void;
  onLocation: (value: string) => void;
  onQuery: (value: string) => void;
  onToggleMoreFilters: () => void;
  onReset: () => void;
}) {
  return (
    <div className="global-filters">
      <FilterCombobox
        label="Industry"
        allLabel="All industries"
        value={selectedIndustry}
        options={industries.map((industry) => ({ value: industry, label: industry }))}
        onChange={onIndustry}
      />
      <FilterCombobox
        label="Location"
        allLabel="All JAPAC locations"
        value={selectedLocation}
        options={markets.map((market) => ({ value: market.code, label: market.name }))}
        onChange={onLocation}
      />
      <label className="filter-field filter-search">
        <span>Search</span>
        <SearchField
          value={query}
          onChange={onQuery}
          placeholder="Name, market, source"
          ariaLabel="Search incidents"
          invalid={Boolean(query.trim()) && resultCount === 0}
        />
      </label>
      <div className="filter-field filter-more">
        <span>Filters</span>
        <Button
          type="button"
          variant="outline"
          className="more-filters-toggle"
          aria-expanded={moreFiltersOpen}
          aria-controls="more-filters-drawer"
          onClick={onToggleMoreFilters}
        >
          <Filter data-icon="inline-start" />
          More filters
          {moreFiltersCount > 0 && (
            <Badge variant="default" className="more-filters-count">
              {moreFiltersCount}
            </Badge>
          )}
        </Button>
      </div>
      <div className="filter-field filter-reset">
        <span>Reset</span>
        <ResetAction onReset={onReset} />
      </div>
    </div>
  );
}
