import { FilterBar } from "@/components/FilterBar";
import { SortableTable } from "@/components/SortableTable";
import { parseFilters, toQuery } from "@/lib/filters";
import { facetOptions } from "@/lib/facets";
import { incidentsFor, scopedIds } from "@/lib/query";

export const dynamic = "force-dynamic";

export default async function Incidents({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFilters(await searchParams);
  const options = await facetOptions();
  const ids = await scopedIds(filters);
  const rows = await incidentsFor(ids);
  return (
    <div>
      <h1 className="text-2xl mb-2">Incidents</h1>
      <p className="text-sm mb-3">{rows.length} approved records. Scope preserved in the URL. Date basis: {filters.dateBasis}.</p>
      <FilterBar filters={filters} action="/incidents" options={options} />
      <p className="text-sm mb-2"><a href={`/api/export?${toQuery(filters)}`}>Export UTF-8 CSV</a></p>
      <div data-member-ids={rows.map((row) => row.id).join(",")} data-member-slugs={rows.map((row) => row.slug).join(",")}>
        {rows.length === 0 ? <p>No incidents in this scope.</p> : <SortableTable rows={rows} />}
      </div>
    </div>
  );
}
