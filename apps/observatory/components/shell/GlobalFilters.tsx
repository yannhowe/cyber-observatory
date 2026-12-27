"use client";

import type { Baseline, Market, Persona } from "@/lib/types";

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
      <div className="lens-row" role="group" aria-label="Persona lens">
        <button type="button" className="chip" aria-pressed={persona === "analyst"} onClick={() => onPersona("analyst")}>
          Analyst
        </button>
        <button type="button" className="chip" aria-pressed={persona === "cloud-se"} onClick={() => onPersona("cloud-se")}>
          Cloud SE Briefing
        </button>
        <button type="button" className="chip" aria-pressed={persona === "customer"} onClick={() => onPersona("customer")}>
          Customer Exposure
        </button>
      </div>
      <label>
        Industry
        <select
          value={selectedIndustry}
          aria-label="Industry"
          onChange={(event) => onIndustry(event.target.value)}
        >
          <option value="">All industries</option>
          {industries.map((industry) => (
            <option key={industry} value={industry}>
              {industry}
            </option>
          ))}
        </select>
      </label>
      <label>
        Location
        <select
          value={selectedLocation}
          aria-label="Location"
          onChange={(event) => onLocation(event.target.value)}
        >
          <option value="">All locations</option>
          {markets.map((market) => (
            <option key={market.code} value={market.code}>
              {market.name}
            </option>
          ))}
        </select>
      </label>
      <div className="lens-row" role="group" aria-label="Industry baseline">
        <button type="button" className="chip" aria-pressed={baseline === "peer"} onClick={() => onBaseline("peer")}>
          Peer baseline
        </button>
        <button type="button" className="chip" aria-pressed={baseline === "global"} onClick={() => onBaseline("global")}>
          Global baseline
        </button>
      </div>
    </div>
  );
}
