"use client";

import { useState } from "react";
import { MARKETS, inactiveFilters, type Filters } from "@/lib/filters";

type Options = {
  sectors: string[];
  organisations: { value: string; label: string }[];
  eventTypes: string[];
  vectors: string[];
  actors: string[];
  products: string[];
  cves: string[];
  techniques: string[];
  clouds: string[];
};

function FacetChecks({
  name,
  label,
  values,
  selected,
}: {
  name: string;
  label: string;
  values: { value: string; label: string }[];
  selected: string[];
}) {
  const [checked, setChecked] = useState<string[]>(selected);
  function toggle(value: string) {
    setChecked((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  }
  return (
    <fieldset className="text-xs border border-line p-2">
      <legend>{label}</legend>
      <input type="hidden" name={name} value={checked.join(",")} />
      <div className="grid gap-1 max-h-32 overflow-auto">
        {values.map((item) => (
          <label key={item.value} className="flex gap-2 items-center">
            <input type="checkbox" checked={checked.includes(item.value)} onChange={() => toggle(item.value)} />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FilterBar({ filters, action, options }: { filters: Filters; action: string; options: Options }) {
  const notes = inactiveFilters(filters);
  return (
    <form action={action} method="get" className="border border-line bg-panel p-3 mb-4">
      <div className="filter-grid">
        <label className="text-xs">From<input className="block w-full bg-ink border border-line px-2 py-1" type="date" name="from" defaultValue={filters.from} /></label>
        <label className="text-xs">To<input className="block w-full bg-ink border border-line px-2 py-1" type="date" name="to" defaultValue={filters.to} /></label>
        <label className="text-xs">Date basis
          <select className="block w-full bg-ink border border-line px-2 py-1" name="dateBasis" defaultValue={filters.dateBasis}>
            <option value="disclosure">First disclosure</option>
            <option value="attack">Attack</option>
            <option value="discovery">Discovery</option>
          </select>
        </label>
        <label className="text-xs">Granularity
          <select className="block w-full bg-ink border border-line px-2 py-1" name="granularity" defaultValue={filters.granularity}>
            <option value="month">Month</option>
            <option value="day">Day</option>
          </select>
        </label>
        <FacetChecks name="market" label="Markets" selected={filters.markets} values={MARKETS.map((market) => ({ value: market, label: market }))} />
        <FacetChecks name="sector" label="Sector" selected={filters.sector} values={options.sectors.map((value) => ({ value, label: value }))} />
        <FacetChecks name="organisation" label="Organisation" selected={filters.organisation} values={options.organisations} />
        <FacetChecks name="eventType" label="Event type" selected={filters.eventType} values={options.eventTypes.map((value) => ({ value, label: value }))} />
        <FacetChecks name="vector" label="Attack vector" selected={filters.vector} values={options.vectors.map((value) => ({ value, label: value }))} />
        <FacetChecks name="verification" label="Verification" selected={filters.verification} values={["confirmed", "corroborated", "reported", "claimed", "disputed"].map((value) => ({ value, label: value }))} />
        <FacetChecks name="evidenceMode" label="Evidence mode" selected={filters.evidenceMode} values={["observed", "inferred", "unknown"].map((value) => ({ value, label: value }))} />
        <FacetChecks name="actor" label="Actor" selected={filters.actor} values={options.actors.map((value) => ({ value, label: value }))} />
        <FacetChecks name="cloud" label="Cloud" selected={filters.cloud} values={options.clouds.map((value) => ({ value, label: value }))} />
        <FacetChecks name="product" label="Product" selected={filters.product} values={options.products.map((value) => ({ value, label: value }))} />
        <FacetChecks name="cve" label="CVE" selected={filters.cve} values={options.cves.map((value) => ({ value, label: value }))} />
        <FacetChecks name="technique" label="Technique" selected={filters.technique} values={options.techniques.map((value) => ({ value, label: value }))} />
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        <button className="border border-amber px-3 py-1 text-sm" type="submit">Apply filters</button>
        <a className="border border-line px-3 py-1 text-sm" href={action}>Reset</a>
      </div>
      {notes.length > 0 && <p className="text-xs text-amber mt-2">{notes.join(" ")}</p>}
      <p className="text-xs mt-2">Tap or use the keyboard to select more than one value in a facet. Values in one facet are OR; facets combine with AND.</p>
    </form>
  );
}
