import { FilterBar } from "@/components/FilterBar";
import { BarChart, HeatGrid } from "@/components/Charts";
import { parseFilters, toQuery } from "@/lib/filters";
import { incidentsFor, knownVectorShare, scopedIds } from "@/lib/query";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Landscape({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFilters(await searchParams);
  const ids = await scopedIds(filters);
  const rows = await incidentsFor(ids);
  const share = await knownVectorShare(ids);
  const series = await publicQuery<{ bucket: string; n: string }>(
    `SELECT date_trunc($2, disclosed_on)::date::text AS bucket, count(*)::text AS n
     FROM public_incidents WHERE id = ANY($1::uuid[]) GROUP BY 1 ORDER BY 1`,
    [ids.length ? ids : ["00000000-0000-0000-0000-000000000000"], filters.granularity],
  );
  const markets = await publicQuery<{ market: string; n: string }>(
    `SELECT market, count(*)::text AS n FROM public_incident_markets WHERE incident_id = ANY($1::uuid[]) GROUP BY market ORDER BY market`,
    [ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]],
  );
  const sectors = await publicQuery<{ sector: string; n: string }>(
    `SELECT COALESCE(o.sector, 'unknown') AS sector, count(DISTINCT io.incident_id)::text AS n
     FROM incident_organisations io JOIN public_organisations o ON o.id = io.organisation_id
     WHERE io.incident_id = ANY($1::uuid[]) GROUP BY 1`,
    [ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]],
  );
  const qs = toQuery(filters);
  return (
    <div>
      <h1 className="text-2xl mb-2">Landscape</h1>
      <p className="text-sm mb-3">Disclosure counts, not underlying attack rates. Denominator: {ids.length} distinct approved incidents. Date basis: {filters.dateBasis}. Known-vector share: {share.share === null ? "unavailable" : `${Math.round(share.share * 100)}%`} ({share.documented}/{share.confirmed || 0}).</p>
      <FilterBar filters={filters} action="/landscape" />
      <BarChart title="Disclosure time series" unit="incidents" points={series.map((row) => ({ label: row.bucket, value: Number(row.n), href: `/incidents?${qs}` }))} />
      <HeatGrid title="Geographic comparison" cells={markets.map((row) => ({ label: row.market, value: Number(row.n), href: `/incidents?${qs}&market=${row.market}` }))} />
      <HeatGrid title="Calendar heatmap" cells={series.map((row) => ({ label: row.bucket, value: Number(row.n), href: `/incidents?${qs}` }))} />
      <BarChart title="Country comparison" unit="incidents" points={markets.map((row) => ({ label: row.market, value: Number(row.n), href: `/incidents?${qs}&market=${row.market}` }))} />
      <HeatGrid title="Industry treemap" cells={sectors.map((row) => ({ label: row.sector, value: Number(row.n), href: `/incidents?${qs}&sector=${row.sector}` }))} />
      <p className="text-sm"><a href={`/api/export?${qs}`}>Export filtered CSV</a> · <a href={`/landscape?${qs}`}>Share this scope</a></p>
      <table className="mt-3"><thead><tr><th>Incident</th><th>Disclosed</th><th>Status</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}><td><a href={`/incidents/${row.slug}`}>{row.slug}</a></td><td>{row.disclosed_on}</td><td>{row.status}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
