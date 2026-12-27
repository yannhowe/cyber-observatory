import { FilterBar } from "@/components/FilterBar";
import { GeographicHeatmap, InteractiveBars, Treemap } from "@/components/InteractiveCharts";
import { StackedMonthlyChart } from "@/components/StackedMonthlyChart";
import { facetOptions } from "@/lib/facets";
import { MARKETS, drillHref, parseFilters, toQuery } from "@/lib/filters";
import { groupMembers } from "@/lib/members";
import { incidentsFor, scopedIds } from "@/lib/query";
import { monthlyStacked, type StackIncident } from "@/lib/stacked";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Landscape({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFilters(await searchParams);
  const options = await facetOptions();
  const ids = await scopedIds(filters);
  const rows = await incidentsFor(ids);
  const safeIds = ids.length ? ids : ["00000000-0000-0000-0000-000000000000"];
  const marketRows = await publicQuery<{ key: string; slug: string; id: string }>(
    `SELECT m.market AS key, i.slug, i.id
     FROM public_incident_markets m JOIN public_incidents i ON i.id = m.incident_id
     WHERE i.id = ANY($1::uuid[]) ORDER BY 1, i.slug`,
    [safeIds],
  );
  const sectorRows = await publicQuery<{ key: string; slug: string; id: string }>(
    `SELECT COALESCE(o.sector, 'unknown') AS key, i.slug, i.id
     FROM public_incidents i
     LEFT JOIN incident_organisations io ON io.incident_id = i.id
     LEFT JOIN public_organisations o ON o.id = io.organisation_id
     WHERE i.id = ANY($1::uuid[]) ORDER BY 1, i.slug`,
    [safeIds],
  );
  const markets = groupMembers(marketRows);
  const sectors = groupMembers(sectorRows);
  const sectorTotal = [...sectors.values()].reduce((sum, value) => sum + value.ids.length, 0);
  const byId = new Map<string, StackIncident>(
    rows.map((row) => [row.id, { id: row.id, slug: row.slug, month: row.disclosed_on.slice(0, 7), markets: [], sectors: [] }]),
  );
  for (const [market, value] of markets.entries()) {
    for (const id of value.ids) byId.get(id)?.markets.push(market);
  }
  for (const [sector, value] of sectors.entries()) {
    for (const id of value.ids) {
      if (sector !== "unknown") byId.get(id)?.sectors.push(sector);
    }
  }
  const stackRows = [...byId.values()];
  const countryStack = monthlyStacked(stackRows, "country", filters.from, filters.to);
  const industryStack = monthlyStacked(stackRows, "industry", filters.from, filters.to);
  const hrefFor = Object.fromEntries(rows.map((row) => [row.slug, drillHref(filters, [row.slug])]));
  const marketMarks = MARKETS.map((code) => {
    const value = markets.get(code) || { ids: [], slugs: [] };
    return {
      id: code,
      label: code,
      value: value.ids.length,
      members: value.ids,
      href: drillHref(filters, value.slugs, { market: code }),
    };
  });
  const qs = toQuery(filters);

  return (
    <div>
      <h1 className="text-2xl mb-2">Landscape</h1>
      <p className="text-sm mb-3">
        Disclosure counts, not underlying attack rates. Denominator: {ids.length} distinct approved incidents.
        Date basis: {filters.dateBasis}. Counting method: one incident per selected market membership, once regionally.
      </p>
      <FilterBar filters={filters} action="/landscape" options={options} />
      <StackedMonthlyChart country={countryStack} industry={industryStack} hrefFor={hrefFor} />
      <GeographicHeatmap marks={marketMarks} />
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
      <p className="text-sm mb-3">
        Treemap membership sums to {sectorTotal} of {ids.length} scoped incidents.
        {sectorTotal === ids.length
          ? " Every scoped incident is in one sector bucket, including unknown where no published sector is recorded."
          : " The treemap does not yet cover every scoped incident."}
        {sectors.get("unknown") ? ` Unknown sector: ${sectors.get("unknown")?.slugs.join(", ")}.` : ""}
      </p>
      <p className="text-sm export-row">
        <a href={`/api/export?${qs}`}>Export filtered CSV</a>
        {" · "}
        <a href={`/api/export-chart?${qs}&format=svg`}>Export chart SVG</a>
        {" · "}
        <a href={`/api/export-chart?${qs}&format=png`}>Export chart PNG</a>
        {" · "}
        <a href={`/landscape?${qs}`}>Share this scope</a>
      </p>
      <table className="mt-3"><thead><tr><th>Incident</th><th>Disclosed</th><th>Status</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}><td><a href={`/incidents/${row.public_code || row.slug}`}>{row.public_code || row.slug}</a></td><td>{row.disclosed_on}</td><td>{row.status}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
