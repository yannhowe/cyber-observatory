import type { GraphData, GraphEdge, GraphNode, Incident } from "@/lib/types";

export const NODE_COLORS: Record<string, string> = {
  incident: "#c6a15b",
  organisation: "#7d9a86",
  sector: "#6f9e8a",
  market: "#7aa0b8",
  eventType: "#8a9a92",
  source: "#9aa39e",
  actor: "#c45c4a",
  campaign: "#c47a3a",
  taxonomy: "#b7a06a",
  cve: "#c4b07a",
};

export const NODE_TYPE_LABELS: Record<string, string> = {
  incident: "Incident",
  organisation: "Organisation",
  sector: "Sector",
  market: "Market",
  eventType: "Event type",
  source: "Evidence",
  actor: "Actor",
  campaign: "Campaign",
  taxonomy: "Technique",
  cve: "CVE",
};

function addNode(nodes: Map<string, GraphNode>, node: GraphNode) {
  if (!nodes.has(node.id)) nodes.set(node.id, node);
}

function addEdge(edges: GraphEdge[], seen: Set<string>, edge: GraphEdge) {
  const key = `${edge.source}|${edge.target}|${edge.type}`;
  if (seen.has(key)) return;
  seen.add(key);
  edges.push(edge);
}

/** Keep exported relationships and add only links already present on incident records. */
export function buildVisibleGraph(exported: GraphData, incidents: Incident[]): GraphData {
  const incidentIds = new Set(incidents.map((incident) => incident.id));
  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();

  for (const node of exported.nodes) {
    if (node.type === "incident") {
      const id = node.id.replace(/^incident:/, "");
      if (!incidentIds.has(id)) continue;
    }
    if (node.type === "market") {
      const code = String(node.meta.code ?? node.id.replace(/^market:/, ""));
      if (!incidents.some((incident) => incident.markets.includes(code))) continue;
    }
    nodes.set(node.id, node);
  }

  for (const edge of exported.edges) {
    if (nodes.has(edge.source) && nodes.has(edge.target)) addEdge(edges, seen, edge);
  }

  for (const incident of incidents) {
    const incidentNode = `incident:${incident.id}`;
    addNode(nodes, {
      id: incidentNode,
      type: "incident",
      label: incident.name,
      meta: { occurredAt: incident.occurredAt, eventTypes: incident.eventTypes },
    });

    for (const sector of incident.sectors) {
      const id = `sector:${sector}`;
      addNode(nodes, { id, type: "sector", label: sector, meta: { sector } });
      addEdge(edges, seen, { source: incidentNode, target: id, type: "in-sector", weight: 1 });
    }

    for (const actor of incident.actors) {
      const id = `actor:${actor}`;
      addNode(nodes, { id, type: "actor", label: actor, meta: { actor } });
      addEdge(edges, seen, { source: incidentNode, target: id, type: "attributed-actor", weight: 1 });
    }

    for (const term of incident.taxonomy) {
      const id = `taxonomy:${term.type}:${term.id}`;
      addNode(nodes, {
        id,
        type: "taxonomy",
        label: term.label || term.id,
        meta: { taxonomyType: term.type, termId: term.id },
      });
      addEdge(edges, seen, { source: incidentNode, target: id, type: "documented-technique", weight: 1 });
    }

    for (const cve of incident.cves) {
      const id = `cve:${cve}`;
      const enrichment = incident.technicalDetails?.cveEnrichment?.find((row) => row.id === cve);
      addNode(nodes, {
        id,
        type: "cve",
        label: cve,
        meta: {
          cve,
          vendor: enrichment?.vendor ?? "",
          product: enrichment?.product ?? "",
          cvssScore: enrichment?.cvssScore ?? null,
          kevDate: enrichment?.kevDate ?? "",
          epssScore: enrichment?.epssScore ?? null,
        },
      });
      addEdge(edges, seen, { source: incidentNode, target: id, type: "cve", weight: 1 });
    }
  }

  const victims = new Map<string, string[]>();
  for (const incident of incidents) {
    for (const cve of incident.cves) {
      const list = victims.get(cve) ?? [];
      list.push(incident.id);
      victims.set(cve, list);
    }
  }
  for (const [cve, incidentIds] of victims) {
    if (incidentIds.length < 2) continue;
    const campaignId = `campaign:${cve}`;
    addNode(nodes, {
      id: campaignId,
      type: "campaign",
      label: `${cve} campaign`,
      meta: { cve, victimCount: incidentIds.length },
    });
    for (const incidentId of incidentIds) {
      addEdge(edges, seen, {
        source: `incident:${incidentId}`,
        target: campaignId,
        type: "cve-campaign",
        weight: incidentIds.length,
      });
    }
  }

  const linked = new Set(edges.flatMap((edge) => [edge.source, edge.target]));
  return {
    nodes: [...nodes.values()].filter((node) => linked.has(node.id) || node.type === "incident"),
    edges,
  };
}

export function filterByNodeTypes(graph: GraphData, enabled: string[]): GraphData {
  if (!enabled.length) return graph;
  const allowed = new Set(enabled);
  const nodes = graph.nodes.filter((node) => allowed.has(node.type));
  const ids = new Set(nodes.map((node) => node.id));
  return {
    nodes,
    edges: graph.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)),
  };
}

export function neighborhoodIds(graph: GraphData, focusId: string): Set<string> {
  const keep = new Set<string>([focusId]);
  for (const edge of graph.edges) {
    if (edge.source === focusId) keep.add(edge.target);
    if (edge.target === focusId) keep.add(edge.source);
  }
  return keep;
}

export function mergeGraphs(...graphs: GraphData[]): GraphData {
  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  for (const graph of graphs) {
    for (const node of graph.nodes) addNode(nodes, node);
  }
  for (const graph of graphs) {
    for (const edge of graph.edges) {
      if (nodes.has(edge.source) && nodes.has(edge.target)) addEdge(edges, seen, edge);
    }
  }
  return { nodes: [...nodes.values()], edges };
}

export function egoNetwork(graph: GraphData, focusId: string, hops = 1): GraphData {
  const adjacency = new Map<string, Set<string>>();
  for (const node of graph.nodes) adjacency.set(node.id, new Set());
  for (const edge of graph.edges) {
    adjacency.get(edge.source)?.add(edge.target);
    adjacency.get(edge.target)?.add(edge.source);
  }
  const keep = new Set<string>([focusId]);
  let frontier = [focusId];
  for (let hop = 0; hop < hops; hop += 1) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const neighbor of adjacency.get(id) ?? []) {
        if (!keep.has(neighbor)) {
          keep.add(neighbor);
          next.push(neighbor);
        }
      }
    }
    frontier = next;
  }
  return {
    nodes: graph.nodes.filter((node) => keep.has(node.id)),
    edges: graph.edges.filter((edge) => keep.has(edge.source) && keep.has(edge.target)),
  };
}

export function degrees(graph: GraphData): Map<string, number> {
  const map = new Map<string, number>();
  for (const node of graph.nodes) map.set(node.id, 0);
  for (const edge of graph.edges) {
    map.set(edge.source, (map.get(edge.source) ?? 0) + 1);
    map.set(edge.target, (map.get(edge.target) ?? 0) + 1);
  }
  return map;
}

export function relatedIncidents(node: GraphNode, incidents: Incident[], graph: GraphData): Incident[] {
  if (node.type === "incident") {
    const id = node.id.replace(/^incident:/, "");
    return incidents.filter((incident) => incident.id === id);
  }
  const neighbors = new Set<string>();
  for (const edge of graph.edges) {
    if (edge.source === node.id) neighbors.add(edge.target);
    if (edge.target === node.id) neighbors.add(edge.source);
  }
  return incidents.filter((incident) => neighbors.has(`incident:${incident.id}`));
}

export function marketCode(node: GraphNode): string | null {
  if (node.type !== "market") return null;
  return String(node.meta.code ?? node.id.replace(/^market:/, ""));
}
