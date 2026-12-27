"use client";

import { ResetAction } from "@/components/motion/ResetAction";
import type { Market } from "@/lib/types";
import { FilterCombobox } from "./FilterCombobox";

export function GlobalFilters({
  industries,
  markets,
  selectedIndustry,
  selectedLocation,
  onIndustry,
  onLocation,
  onReset,
}: {
  industries: string[];
  markets: Market[];
  selectedIndustry: string;
  selectedLocation: string;
  onIndustry: (value: string) => void;
  onLocation: (value: string) => void;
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
        allLabel="All JPAC locations"
        value={selectedLocation}
        options={markets.map((market) => ({ value: market.code, label: market.name }))}
        onChange={onLocation}
      />
      <div className="filter-field filter-reset">
        <span>Reset</span>
        <ResetAction onReset={onReset} />
      </div>
    </div>
  );
}
