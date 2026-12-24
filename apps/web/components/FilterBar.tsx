import { MARKETS, inactiveFilters, type Filters } from "@/lib/filters";

export function FilterBar({ filters, action }: { filters: Filters; action: string }) {
  const notes = inactiveFilters(filters);
  return (
    <form action={action} method="get" className="border border-line bg-panel p-3 mb-4 grid gap-2">
      <div className="grid grid-2 gap-2" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
        <label className="text-xs">From<input className="block w-full bg-ink border border-line px-2 py-1" type="date" name="from" defaultValue={filters.from} /></label>
        <label className="text-xs">To<input className="block w-full bg-ink border border-line px-2 py-1" type="date" name="to" defaultValue={filters.to} /></label>
        <label className="text-xs">Date basis
          <select className="block w-full bg-ink border border-line px-2 py-1" name="dateBasis" defaultValue={filters.dateBasis}>
            <option value="disclosure">First disclosure</option>
            <option value="attack">Attack</option>
            <option value="discovery">Discovery</option>
          </select>
        </label>
        <label className="text-xs">Markets
          <input className="block w-full bg-ink border border-line px-2 py-1" name="market" defaultValue={filters.markets.join(",")} placeholder={MARKETS.join(",")} />
        </label>
        <label className="text-xs">Verification
          <input className="block w-full bg-ink border border-line px-2 py-1" name="verification" defaultValue={filters.verification.join(",")} placeholder="confirmed" />
        </label>
        <label className="text-xs">Technique
          <input className="block w-full bg-ink border border-line px-2 py-1" name="technique" defaultValue={filters.technique.join(",")} />
        </label>
        <label className="text-xs">Evidence mode
          <input className="block w-full bg-ink border border-line px-2 py-1" name="evidenceMode" defaultValue={filters.evidenceMode.join(",")} placeholder="observed" />
        </label>
        <label className="text-xs">Granularity
          <select className="block w-full bg-ink border border-line px-2 py-1" name="granularity" defaultValue={filters.granularity}>
            <option value="month">Month</option>
            <option value="day">Day</option>
          </select>
        </label>
      </div>
      <div className="flex gap-2">
        <button className="border border-amber px-3 py-1 text-sm" type="submit">Apply filters</button>
        <a className="border border-line px-3 py-1 text-sm" href={action}>Reset</a>
      </div>
      {notes.length > 0 && <p className="text-xs text-amber">{notes.join(" ")}</p>}
    </form>
  );
}
