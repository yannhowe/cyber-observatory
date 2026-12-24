import { FilterBar } from "@/components/FilterBar";
import { parseFilters, toQuery } from "@/lib/filters";
import { incidentsFor, scopedIds } from "@/lib/query";

export const dynamic = "force-dynamic";

export default async function Incidents({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFilters(await searchParams);
  const ids = await scopedIds(filters);
  const rows = await incidentsFor(ids);
  return (
    <div>
      <h1 className="text-2xl mb-2">Incidents</h1>
      <p className="text-sm mb-3">{rows.length} approved records. Scope preserved in the URL.</p>
      <FilterBar filters={filters} action="/incidents" />
      <p className="text-sm mb-2"><a href={`/api/export?${toQuery(filters)}`}>Export UTF-8 CSV</a></p>
      {rows.length === 0 ? <p>No incidents in this scope.</p> : (
        <table>
          <thead><tr><th>Slug</th><th>Disclosed</th><th>Status</th><th>Summary</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td><a href={`/incidents/${row.slug}`}>{row.slug}</a></td>
                <td>{row.disclosed_on}</td>
                <td>{row.status}</td>
                <td>{row.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
