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

function MultiSelect({ name, label, values, selected }: { name: string; label: string; values: { value: string; label: string }[]; selected: string[] }) {
  return (
    <label className="text-xs">
      {label}
      <select className="block w-full bg-ink border border-line px-2 py-1" name={name} multiple size={Math.min(4, Math.max(2, values.length))} defaultValue={selected}>
        {values.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>
    </label>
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
        <MultiSelect name="market" label="Markets" selected={filters.markets} values={MARKETS.map((market) => ({ value: market, label: market }))} />
        <MultiSelect name="sector" label="Sector" selected={filters.sector} values={options.sectors.map((value) => ({ value, label: value }))} />
        <MultiSelect name="organisation" label="Organisation" selected={filters.organisation} values={options.organisations} />
        <MultiSelect name="eventType" label="Event type" selected={filters.eventType} values={options.eventTypes.map((value) => ({ value, label: value }))} />
        <MultiSelect name="vector" label="Attack vector" selected={filters.vector} values={options.vectors.map((value) => ({ value, label: value }))} />
        <MultiSelect name="verification" label="Verification" selected={filters.verification} values={["confirmed", "corroborated", "reported", "claimed", "disputed"].map((value) => ({ value, label: value }))} />
        <MultiSelect name="evidenceMode" label="Evidence mode" selected={filters.evidenceMode} values={["observed", "inferred", "unknown"].map((value) => ({ value, label: value }))} />
        <MultiSelect name="actor" label="Actor" selected={filters.actor} values={options.actors.map((value) => ({ value, label: value }))} />
        <MultiSelect name="cloud" label="Cloud" selected={filters.cloud} values={options.clouds.map((value) => ({ value, label: value }))} />
        <MultiSelect name="product" label="Product" selected={filters.product} values={options.products.map((value) => ({ value, label: value }))} />
        <MultiSelect name="cve" label="CVE" selected={filters.cve} values={options.cves.map((value) => ({ value, label: value }))} />
        <MultiSelect name="technique" label="Technique" selected={filters.technique} values={options.techniques.map((value) => ({ value, label: value }))} />
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        <button className="border border-amber px-3 py-1 text-sm" type="submit">Apply filters</button>
        <a className="border border-line px-3 py-1 text-sm" href={action}>Reset</a>
      </div>
      {notes.length > 0 && <p className="text-xs text-amber mt-2">{notes.join(" ")}</p>}
      <p className="text-xs mt-2">Hold Ctrl or Command to select more than one value in a facet. Values in one facet are OR; facets combine with AND.</p>
    </form>
  );
}
