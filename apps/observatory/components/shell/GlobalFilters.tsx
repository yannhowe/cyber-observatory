"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Baseline, Market, Persona } from "@/lib/types";
import { FilterCombobox } from "./FilterCombobox";

export function GlobalFilters({
  industries,
  markets,
  selectedIndustry,
  selectedLocation,
  persona,
  baseline,
  onIndustry,
  onLocation,
  onPersona,
  onBaseline,
}: {
  industries: string[];
  markets: Market[];
  selectedIndustry: string;
  selectedLocation: string;
  persona: Persona;
  baseline: Baseline;
  onIndustry: (value: string) => void;
  onLocation: (value: string) => void;
  onPersona: (value: Persona) => void;
  onBaseline: (value: Baseline) => void;
}) {
  return (
    <div className="global-filters">
      <Tabs value={persona} onValueChange={(value) => onPersona(value as Persona)}>
        <TabsList variant="line" aria-label="Persona lens">
          <TabsTrigger value="analyst">Analyst</TabsTrigger>
          <TabsTrigger value="cloud-se">Cloud SE Briefing</TabsTrigger>
          <TabsTrigger value="customer">Customer Exposure</TabsTrigger>
        </TabsList>
      </Tabs>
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
      <Tabs value={baseline} onValueChange={(value) => onBaseline(value as Baseline)}>
        <TabsList variant="line" aria-label="Industry baseline">
          <TabsTrigger value="peer">Peer baseline</TabsTrigger>
          <TabsTrigger value="global">Global baseline</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
