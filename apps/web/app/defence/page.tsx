import { FilterBar } from "@/components/FilterBar";
import { InteractiveHeat, Sankey } from "@/components/InteractiveCharts";
import { drillHref, parseFilters, toQuery } from "@/lib/filters";
import { facetOptions } from "@/lib/facets";
import { groupMembers } from "@/lib/members";
import { scopedIds } from "@/lib/query";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Defence({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFilters(await searchParams);
  const options = await facetOptions();
  const mode = filters.evidenceMode.length ? filters.evidenceMode : ["observed"];
  const ids = await scopedIds({ ...filters, evidenceMode: mode });
  const safeIds = ids.length ? ids : ["00000000-0000-0000-0000-000000000000"];
  const techniqueRows = await publicQuery<{ key: string; slug: string; id: string; mode: string }>(
    `SELECT t.external_id || ' ' || it.mode AS key, i.slug, i.id, it.mode
     FROM public_incident_terms it
     JOIN terms t ON t.id = it.term_id
     JOIN public_incidents i ON i.id = it.incident_id
     WHERE it.incident_id = ANY($1::uuid[])`,
    [safeIds],
  );
  const grouped = groupMembers(techniqueRows);
  const mappings = await publicQuery<{ external_id: string; category: string; capability: string; function: string; limitations: string }>(
    `SELECT t.external_id, m.category, m.capability, m.function, m.limitations
     FROM public_mappings m JOIN terms t ON t.id = m.technique_term_id
     ORDER BY t.external_id, m.category`,
  );
  const harbour = grouped.get("T1566 observed") || grouped.get("T1566 inferred") || { slugs: [], ids: [] };
  return (
    <div>
      <h1 className="text-2xl mb-2">Defence</h1>
      <p className="text-sm mb-3">Documented observations are the default. Add evidenceMode=inferred to include the inferred overlay. Mappings show curated relevance, not a measured prevention rate.</p>
      <FilterBar filters={filters} action="/defence" options={options} />
      <InteractiveHeat
        title="ATT&CK heatmap"
        marks={[...grouped.entries()].map(([key, value]) => ({
          id: key,
          label: key,
          value: value.ids.length,
          members: value.ids,
          href: drillHref({ ...filters, evidenceMode: [key.split(" ")[1] || "observed"] }, value.slugs, { technique: key.split(" ")[0] }),
        }))}
      />
      <Sankey
        links={mappings.map((row) => ({
          id: row.external_id + row.category,
          from: row.external_id,
          mid: row.capability,
          to: row.category,
          count: harbour.ids.length,
          members: harbour.ids,
          href: drillHref(filters, harbour.slugs, { technique: row.external_id }),
        }))}
      />
      <p className="text-sm">Distinct incidents behind T1566 mappings: {harbour.ids.length}. Labelled relationships: {mappings.length}. No prevention claim.</p>
      <p className="text-sm"><a href={`/defence?${toQuery({ ...filters, evidenceMode: ["inferred"] })}`}>Show inferred overlay</a></p>
    </div>
  );
}
