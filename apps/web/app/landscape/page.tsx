import { FilterBar } from "@/components/FilterBar";
import { CalendarHeatmap, GeographicHeatmap, InteractiveBars, Treemap } from "@/components/InteractiveCharts";
import { facetOptions } from "@/lib/facets";
import { drillHref, parseFilters, toQuery } from "@/lib/filters";
import { groupMembers } from "@/lib/members";
import { incidentsFor, knownVectorShare, scopedIds } from "@/lib/query";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Landscape({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFilters(await searchParams);
  const options = await facetOptions();
  const ids = await scopedIds(filters);
  const rows = await incidentsFor(ids);
  const share = await knownVectorShare(ids);
  const safeIds = ids.length ? ids : ["00000000-0000-0000-0000-000000000000"];
  const seriesRows = await publicQuery<{ key: string; slug: string; id: string }>(
    `SELECT date_trunc($2, disclosed_on)::date::text AS key, slug, id
     FROM public_incidents WHERE id = ANY($1::uuid[]) ORDER BY 1, slug`,
    [safeIds, filters.granularity],
  );
  const marketRows = await publicQuery<{ key: string; slug: string; id: string }>(
    `SELECT m.market AS key, i.slug, i.id
     FROM public_incident_markets m JOIN public_incidents i ON i.id = m.incident_id
     WHERE i.id = ANY($1::uuid[]) ORDER BY 1, i.slug`,
    [safeIds],
  );
  const sectorRows = await publicQuery<{ key: string; slug: string; id: string }>(
    `SELECT COALESCE(o.sector, 'unknown') AS key, i.slug, i.id
     FROM incident_organisations io
     JOIN public_organisations o ON o.id = io.organisation_id
     JOIN public_incidents i ON i.id = io.incident_id
     WHERE i.id = ANY($1::uuid[]) ORDER BY 1, i.slug`,
    [safeIds],
  );
  const dayRows = await publicQuery<{ key: string; slug: string; id: string }>(
    `SELECT disclosed_on::text AS key, slug, id FROM public_incidents WHERE id = ANY($1::uuid[]) ORDER BY 1, slug`,
    [safeIds],
  );
  const series = groupMembers(seriesRows);
  const days = groupMembers(dayRows);
  const markets = groupMembers(marketRows);
  const sectors = groupMembers(sectorRows);
  const qs = toQuery(filters);
  const previous = await publicQuery<{ n: string }>(
    `SELECT count(*)::text AS n FROM public_incidents
     WHERE disclosed_on >= ($1::date - ($2::date - $1::date)) AND disclosed_on < $1::date`,
    [filters.from, filters.to],
  );

  return (
    <div>
      <h1 className="text-2xl mb-2">Landscape</h1>
      <p className="text-sm mb-3">
        Disclosure counts, not underlying attack rates. Denominator: {ids.length} distinct approved incidents.
        Date basis: {filters.dateBasis}. Counting method: one incident per selected market membership, once regionally.
        Known-vector share: {share.share === null ? "unavailable" : `${Math.round(share.share * 100)}%`} ({share.documented}/{share.confirmed || 0}).
        Equal previous window: {previous[0]?.n || 0} incidents. Updated from the current published revision.
      </p>
      <FilterBar filters={filters} action="/landscape" options={options} />
      <InteractiveBars
        title="Disclosure time series"
        unit="incidents"
        marks={[...series.entries()].map(([key, value]) => ({
          id: key, label: key, value: value.ids.length, members: value.ids, href: drillHref(filters, value.slugs),
        }))}
      />
      <GeographicHeatmap
        marks={[...markets.entries()].map(([key, value]) => ({
          id: key, label: key, value: value.ids.length, members: value.ids, href: drillHref(filters, value.slugs, { market: key }),
        }))}
      />
      <CalendarHeatmap
        marks={[...days.entries()].map(([key, value]) => ({
          id: `cal-${key}`, label: key, value: value.ids.length, members: value.ids, href: drillHref(filters, value.slugs),
        }))}
      />
      <InteractiveBars
        title="Country comparison"
        unit="incidents"
        marks={[...markets.entries()].map(([key, value]) => ({
          id: `country-${key}`, label: key, value: value.ids.length, members: value.ids, href: drillHref(filters, value.slugs, { market: key }),
        }))}
      />
      <Treemap
        title="Industry treemap"
        marks={[...sectors.entries()].map(([key, value]) => ({
          id: key, label: key, value: value.ids.length, members: value.ids, href: drillHref(filters, value.slugs, { sector: key }),
        }))}
      />
      <p className="text-sm">
        <a href={`/api/export?${qs}`}>Export filtered CSV</a>
        {" · "}
        <a href={`/api/export-chart?${qs}&format=svg`}>Export chart SVG</a>
        {" · "}
        <a href={`/api/export-chart?${qs}&format=png`}>Export chart PNG</a>
        {" · "}
        <a href={`/landscape?${qs}`}>Share this scope</a>
      </p>
      <table className="mt-3"><thead><tr><th>Incident</th><th>Disclosed</th><th>Status</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}><td><a href={`/incidents/${row.slug}`}>{row.slug}</a></td><td>{row.disclosed_on}</td><td>{row.status}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
