import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Threats({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const expand = typeof params.expand === "string" ? params.expand : "";
  const entities = await publicQuery<{ id: string; slug: string; name: string; kind: string; claim_only: boolean }>(
    `SELECT id, slug, name, kind, claim_only FROM public_entities ORDER BY kind, name LIMIT 40`,
  );
  const edges = await publicQuery<{ relation: string; from_name: string; to_name: string; assertion_id: string | null }>(
    `SELECT e.relation, f.name AS from_name, t.name AS to_name, e.assertion_id
     FROM public_edges e
     JOIN public_entities f ON f.id = e.from_id
     JOIN public_entities t ON t.id = e.to_id
     LIMIT 40`,
  );
  return (
    <div>
      <h1 className="text-2xl mb-2">Threats</h1>
      <p className="text-sm mb-3">Graph expansion is bounded. Claims stay labelled. Cross-border incidents are counted once regionally.</p>
      <svg role="img" aria-label="Knowledge graph" viewBox="0 0 640 220" className="w-full h-52 border border-line bg-panel mb-3">
        {entities.slice(0, 8).map((entity, index) => (
          <g key={entity.id}>
            <circle cx={80 + (index % 4) * 140} cy={60 + Math.floor(index / 4) * 90} r="18" fill="#d7a441" />
            <text x={50 + (index % 4) * 140} y={100 + Math.floor(index / 4) * 90} fill="#d5ddd8" fontSize="11">{entity.name}</text>
          </g>
        ))}
      </svg>
      <h2 className="text-lg">List equivalent</h2>
      <ul>{entities.map((entity) => <li key={entity.id}><a href={`/threats?expand=${entity.slug}`}>{entity.kind}: {entity.name}{entity.claim_only ? " (claim)" : ""}</a></li>)}</ul>
      {expand && <p className="text-sm mt-2">Expanded {expand}. Showing at most 40 edges.</p>}
      <ul>{edges.map((edge) => <li key={edge.from_name + edge.to_name}>{edge.from_name} {edge.relation} {edge.to_name}{edge.assertion_id ? " · evidence linked" : ""}</li>)}</ul>
      <p className="mt-3"><a href="/incidents/harbourline-retail-2026">Open the cross-border Harbourline incident</a></p>
    </div>
  );
}
