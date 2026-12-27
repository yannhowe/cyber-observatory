"use client";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Market, RegionScope } from "@/lib/types";
import { FilterCombobox } from "./FilterCombobox";

export function GlobalFilters({
  industries,
  markets,
  selectedIndustry,
  selectedLocation,
  region,
  onIndustry,
  onLocation,
  onRegion,
  onReset,
}: {
  industries: string[];
  markets: Market[];
  selectedIndustry: string;
  selectedLocation: string;
  region: RegionScope;
  onIndustry: (value: string) => void;
  onLocation: (value: string) => void;
  onRegion: (value: RegionScope) => void;
  onReset: () => void;
}) {
  return (
    <div className="global-filters">
      <div className="filter-field">
        <span>Region</span>
        <Tabs value={region} onValueChange={(value) => onRegion(value as RegionScope)}>
          <TabsList aria-label="Region scope">
            <TabsTrigger value="jpac">JPAC</TabsTrigger>
            <TabsTrigger value="global">Global</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <FilterCombobox
        label="Industry"
        allLabel="All industries"
        value={selectedIndustry}
        options={industries.map((industry) => ({ value: industry, label: industry }))}
        onChange={onIndustry}
      />
      <FilterCombobox
        label="Location"
        allLabel={region === "jpac" ? "All JPAC locations" : "All locations"}
        value={selectedLocation}
        options={markets.map((market) => ({ value: market.code, label: market.name }))}
        onChange={onLocation}
      />
      <div className="filter-field filter-reset">
        <span>Reset</span>
        <Button type="button" variant="outline" onClick={onReset}>
          Reset all filters
        </Button>
      </div>
    </div>
  );
}
