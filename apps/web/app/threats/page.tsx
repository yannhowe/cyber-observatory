import { KnowledgeGraph } from "@/components/InteractiveCharts";
import { config } from "@/lib/config";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Threats({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const expand = typeof params.expand === "string" ? params.expand : "";
  const entities = await publicQuery<{ id: string; slug: string; name: string; kind: string; claim_only: boolean }>(
    config.realPublic
      ? `SELECT id, slug, name, kind, claim_only FROM public_entities
         WHERE slug NOT LIKE 'fixture%' AND slug NOT LIKE 'harbour-%'
         ORDER BY kind, name LIMIT 40`
      : `SELECT id, slug, name, kind, claim_only FROM public_entities ORDER BY kind, name LIMIT 40`,
  );
  const edges = await publicQuery<{ id: string; relation: string; from_id: string; to_id: string; from_name: string; to_name: string; assertion_id: string | null }>(
    `SELECT e.id, e.relation, e.from_id, e.to_id, f.name AS from_name, t.name AS to_name, e.assertion_id
     FROM public_edges e
     JOIN public_entities f ON f.id = e.from_id
     JOIN public_entities t ON t.id = e.to_id
     ${config.realPublic ? "WHERE f.slug NOT LIKE 'fixture%' AND t.slug NOT LIKE 'fixture%' AND f.slug NOT LIKE 'harbour-%' AND t.slug NOT LIKE 'harbour-%'" : ""}
     LIMIT 40`,
  );
  return (
    <div>
      <h1 className="text-2xl mb-2">Threats</h1>
      <p className="text-sm mb-3">Graph expansion is bounded. Claims stay labelled. A cross-border incident is counted once regionally.</p>
      <KnowledgeGraph
        nodes={entities}
        edges={edges.map((edge) => ({
          id: edge.id,
          from: edge.from_name,
          to: edge.to_name,
          fromId: edge.from_id,
          toId: edge.to_id,
          relation: `${edge.relation}${edge.assertion_id ? " · evidence linked" : " · curated link"}`,
          href: `/threats?expand=${encodeURIComponent(edge.from_name)}`,
        }))}
      />
      {expand && <p className="text-sm mt-2">Expanded {expand}. Showing at most 40 edges.</p>}
      {config.realPublic
        ? <p className="mt-3"><a href="/incidents/woolworths-online-2026">Open the Woolworths incident affecting New Zealand and Australia</a></p>
        : <p className="mt-3"><a href="/incidents/harbourline-retail-2026">Open the cross-border Harbourline incident</a></p>}
    </div>
  );
}
