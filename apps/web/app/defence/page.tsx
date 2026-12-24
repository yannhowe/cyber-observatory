import { FilterBar } from "@/components/FilterBar";
import { HeatGrid } from "@/components/Charts";
import { parseFilters, toQuery } from "@/lib/filters";
import { scopedIds } from "@/lib/query";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Defence({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFilters(await searchParams);
  const ids = await scopedIds({ ...filters, evidenceMode: filters.evidenceMode.length ? filters.evidenceMode : ["observed"] });
  const techniques = await publicQuery<{ external_id: string; name: string; n: string; mode: string }>(
    `SELECT t.external_id, t.name, it.mode, count(DISTINCT it.incident_id)::text AS n
     FROM public_incident_terms it JOIN terms t ON t.id = it.term_id
     WHERE it.incident_id = ANY($1::uuid[])
     GROUP BY t.external_id, t.name, it.mode`,
    [ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]],
  );
  const mappings = await publicQuery<{ external_id: string; category: string; capability: string; function: string; limitations: string }>(
    `SELECT t.external_id, m.category, m.capability, m.function, m.limitations
     FROM public_mappings m JOIN terms t ON t.id = m.technique_term_id`,
  );
  const qs = toQuery(filters);
  return (
    <div>
      <h1 className="text-2xl mb-2">Defence</h1>
      <p className="text-sm mb-3">Documented observations are the default. Mappings show curated relevance, not a measured prevention rate. Overlapping categories can share one incident.</p>
      <FilterBar filters={filters} action="/defence" />
      <HeatGrid title="ATT&CK heatmap" cells={techniques.map((row) => ({ label: `${row.external_id} ${row.mode}`, value: Number(row.n), href: `/incidents?${qs}&technique=${row.external_id}&evidenceMode=${row.mode}` }))} />
      <h2 className="text-lg mt-4">Vector to capability to category</h2>
      <svg role="img" aria-label="Sankey of technique to category" viewBox="0 0 640 180" className="w-full h-44 border border-line bg-panel">
        {mappings.map((row, index) => (
          <g key={row.category + row.external_id}>
            <text x="8" y={24 + index * 28} fill="#d5ddd8" fontSize="12">{row.external_id}</text>
            <text x="180" y={24 + index * 28} fill="#d5ddd8" fontSize="12">{row.capability}</text>
            <text x="400" y={24 + index * 28} fill="#d5ddd8" fontSize="12">{row.category}</text>
            <line x1="90" y1={20 + index * 28} x2="170" y2={20 + index * 28} stroke="#d7a441" />
            <line x1="330" y1={20 + index * 28} x2="390" y2={20 + index * 28} stroke="#d7a441" />
          </g>
        ))}
      </svg>
      <ul className="text-sm mt-2">{mappings.map((row) => <li key={row.category}>{row.external_id} → {row.capability} → {row.category} ({row.function}). {row.limitations}</li>)}</ul>
    </div>
  );
}
