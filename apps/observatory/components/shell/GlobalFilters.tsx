"use client";

import type { Market } from "@/lib/types";
import { FilterCombobox } from "./FilterCombobox";

export function GlobalFilters({
  industries,
  markets,
  selectedIndustry,
  selectedLocation,
  onIndustry,
  onLocation,
}: {
  industries: string[];
  markets: Market[];
  selectedIndustry: string;
  selectedLocation: string;
  onIndustry: (value: string) => void;
  onLocation: (value: string) => void;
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
        allLabel="All locations"
        value={selectedLocation}
        options={markets.map((market) => ({ value: market.code, label: market.name }))}
        onChange={onLocation}
      />
    </div>
  );
}
