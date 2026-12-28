import type { GraphData, GraphEdge, GraphNode, Incident } from "@/lib/types";

const CONTROL_CATEGORY_LABELS: Record<string, string> = {
  "cloud-cspm": "Cloud / CSPM",
  "endpoint-edr": "Endpoint / EDR",
  network: "Network",
  application: "Application",
  "identity-iam": "Identity / IAM",
  "third-party": "Third-Party / Supply Chain",
};

function controlCategoryLabel(id: string) {
  return CONTROL_CATEGORY_LABELS[id] ?? id;
}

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
  controlCategory: "#6a8fb7",
};

export const NODE_TYPE_LABELS: Record<string, string> = {
  incident: "Incident",
  organisation: "Organisation",
  sector: "Industry",
  market: "Market",
  eventType: "Event type",
  source: "Evidence",
  actor: "Actor",
  campaign: "Campaign",
  taxonomy: "Technique",
  cve: "CVE",
  controlCategory: "Control category",
};

export const CROSS_CATEGORY_EDGE_TYPES = new Set([
  "targets-sector",
  "active-in",
  "uses-method",
  "targeted",
  "exploits",
  "uses-technique",
  "in-sector",
  "based-in",
  "mitigated-by",
  "exposed-to",
  "affected-sector",
]);

const SMALL_SLICE_LIMIT = 24;

function addNode(nodes: Map<string, GraphNode>, node: GraphNode) {
  if (!nodes.has(node.id)) nodes.set(node.id, node);
}

function addEdge(edges: GraphEdge[], seen: Set<string>, edge: GraphEdge) {
  const key = `${edge.source}|${edge.target}|${edge.type}`;
  if (seen.has(key)) return;
  seen.add(key);
  edges.push(edge);
}

function bump(counts: Map<string, number>, key: string) {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function pairKey(left: string, right: string) {
  return `${left}\0${right}`;
}

function splitPair(key: string): [string, string] {
  const split = key.indexOf("\0");
  return [key.slice(0, split), key.slice(split + 1)];
}

function organisationNodeId(org: { id?: string }) {
  const id = String(org.id || "").trim();
  return id ? `organisation:${id}` : "";
}

function recordedControlCategories(incident: Incident): string[] {
  return [...new Set((incident.controlCategories ?? []).map((value) => value.trim()).filter(Boolean))];
}

/** Dense co-occurrence pairs need a higher floor on the full corpus than on a small filtered slice. */
export function crossCategoryMinWeight(incidentCount: number): number {
  return incidentCount > 0 && incidentCount <= SMALL_SLICE_LIMIT ? 1 : 2;
}

export function isCrossCategoryEdge(edge: Pick<GraphEdge, "type">): boolean {
  return CROSS_CATEGORY_EDGE_TYPES.has(edge.type);
}

function addCrossCategoryEdges(
  nodes: Map<string, GraphNode>,
  edges: GraphEdge[],
  seen: Set<string>,
  incidents: Incident[],
) {
  const counts = new Map<string, Map<string, number>>();
  const bumpPair = (type: string, source: string, target: string) => {
    if (!source || !target || source === target) return;
    const bucket = counts.get(type) ?? new Map<string, number>();
    bump(bucket, pairKey(source, target));
    counts.set(type, bucket);
  };

  for (const incident of incidents) {
    const organisations = (incident.organisations ?? [])
      .map((org) => {
        const id = organisationNodeId(org);
        if (id) {
          addNode(nodes, {
            id,
            type: "organisation",
            label: org.name || org.id,
            meta: { sector: org.sector ?? "" },
          });
        }
        return { id, sector: String(org.sector || "").trim() };
      })
      .filter((org) => org.id);

    for (const actor of incident.actors) {
      const actorId = `actor:${actor}`;
      addNode(nodes, { id: actorId, type: "actor", label: actor, meta: { actor } });
      for (const sector of incident.sectors) bumpPair("targets-sector", actorId, `sector:${sector}`);
      for (const market of incident.markets) bumpPair("active-in", actorId, `market:${market}`);
      for (const eventType of incident.eventTypes) bumpPair("uses-method", actorId, `event:${eventType}`);
      for (const org of organisations) bumpPair("targeted", actorId, org.id);
      for (const cve of incident.cves) bumpPair("exploits", actorId, `cve:${cve}`);
      for (const term of incident.taxonomy) {
        bumpPair("uses-technique", actorId, `taxonomy:${term.type}:${term.id}`);
      }
    }

    for (const org of organisations) {
      const sectors = org.sector ? [org.sector] : incident.sectors;
      for (const sector of sectors) bumpPair("in-sector", org.id, `sector:${sector}`);
      for (const market of incident.markets) bumpPair("based-in", org.id, `market:${market}`);
    }

    for (const eventType of incident.eventTypes) {
      for (const category of recordedControlCategories(incident)) {
        bumpPair("mitigated-by", `event:${eventType}`, `control:${category}`);
      }
    }

    for (const sector of incident.sectors) {
      for (const eventType of incident.eventTypes) bumpPair("exposed-to", `sector:${sector}`, `event:${eventType}`);
      for (const market of incident.markets) bumpPair("affected-sector", `market:${market}`, `sector:${sector}`);
    }
  }

  const denseMin = crossCategoryMinWeight(incidents.length);
  const alwaysKeep = new Set([
    "targets-sector",
    "active-in",
    "uses-method",
    "targeted",
    "exploits",
    "uses-technique",
    "in-sector",
    "based-in",
    "mitigated-by",
  ]);

  for (const [type, bucket] of counts) {
    const minWeight = alwaysKeep.has(type) ? 1 : denseMin;
    for (const [key, weight] of bucket) {
      if (weight < minWeight) continue;
      const [source, target] = splitPair(key);
      if (!nodes.has(source) || !nodes.has(target)) continue;
      addEdge(edges, seen, { source, target, type, weight });
    }
  }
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
    if (isCrossCategoryEdge(edge)) continue;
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

    for (const market of incident.markets) {
      const id = `market:${market}`;
      addNode(nodes, {
        id,
        type: "market",
        label: String(nodes.get(id)?.label ?? market),
        meta: { ...(nodes.get(id)?.meta ?? {}), code: market },
      });
      addEdge(edges, seen, { source: incidentNode, target: id, type: "disclosed-in", weight: 1 });
    }

    for (const eventType of incident.eventTypes) {
      const id = `event:${eventType}`;
      addNode(nodes, { id, type: "eventType", label: eventType, meta: {} });
      addEdge(edges, seen, { source: incidentNode, target: id, type: "classified-as", weight: 1 });
    }

    for (const org of incident.organisations ?? []) {
      const id = organisationNodeId(org);
      if (!id) continue;
      addNode(nodes, {
        id,
        type: "organisation",
        label: org.name || org.id,
        meta: { sector: org.sector ?? "" },
      });
      addEdge(edges, seen, { source: incidentNode, target: id, type: "affects", weight: 1 });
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

    for (const category of recordedControlCategories(incident)) {
      const id = `control:${category}`;
      addNode(nodes, {
        id,
        type: "controlCategory",
        label: controlCategoryLabel(category),
        meta: { category },
      });
      addEdge(edges, seen, { source: incidentNode, target: id, type: "control-category", weight: 1 });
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
  for (const [cve, victimIds] of victims) {
    if (victimIds.length < 2) continue;
    const campaignId = `campaign:${cve}`;
    addNode(nodes, {
      id: campaignId,
      type: "campaign",
      label: `${cve} campaign`,
      meta: { cve, victimCount: victimIds.length },
    });
    for (const incidentId of victimIds) {
      addEdge(edges, seen, {
        source: `incident:${incidentId}`,
        target: campaignId,
        type: "cve-campaign",
        weight: victimIds.length,
      });
    }
  }

  addCrossCategoryEdges(nodes, edges, seen, incidents);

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

function incidentsForNode(node: GraphNode, incidents: Incident[]): Incident[] {
  if (node.type === "organisation") {
    const raw = node.id.replace(/^organisation:/, "");
    return incidents.filter((incident) =>
      (incident.organisations ?? []).some((org) => org.id === raw || org.name === node.label),
    );
  }
  if (node.type === "sector") {
    const sector = String(node.meta.sector ?? node.label ?? node.id.replace(/^sector:/, ""));
    return incidents.filter((incident) => incident.sectors.includes(sector));
  }
  if (node.type === "market") {
    const code = String(node.meta.code ?? node.id.replace(/^market:/, ""));
    return incidents.filter((incident) => incident.markets.includes(code));
  }
  if (node.type === "eventType") {
    const eventType = String(node.label ?? node.id.replace(/^event:/, ""));
    return incidents.filter((incident) => incident.eventTypes.includes(eventType));
  }
  if (node.type === "actor") {
    const actor = String(node.meta.actor ?? node.label ?? node.id.replace(/^actor:/, ""));
    return incidents.filter((incident) => incident.actors.includes(actor));
  }
  if (node.type === "taxonomy") {
    const termId = String(node.meta.termId ?? "");
    const taxonomyType = String(node.meta.taxonomyType ?? "");
    return incidents.filter((incident) =>
      incident.taxonomy.some((term) => term.id === termId && (!taxonomyType || term.type === taxonomyType)),
    );
  }
  if (node.type === "cve") {
    const cve = String(node.meta.cve ?? node.label ?? node.id.replace(/^cve:/, ""));
    return incidents.filter((incident) => incident.cves.includes(cve));
  }
  if (node.type === "campaign") {
    const cve = String(node.meta.cve ?? node.id.replace(/^campaign:/, ""));
    return incidents.filter((incident) => incident.cves.includes(cve));
  }
  if (node.type === "controlCategory") {
    const category = String(node.meta.category ?? node.id.replace(/^control:/, ""));
    return incidents.filter((incident) => recordedControlCategories(incident).includes(category));
  }
  if (node.type === "source") {
    const url = String(node.meta.url ?? "");
    const publisher = node.label;
    return incidents.filter((incident) =>
      incident.sources.some((source) => (url && source.url === url) || source.publisher === publisher),
    );
  }
  return [];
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
  const linked = incidents.filter((incident) => neighbors.has(`incident:${incident.id}`));
  if (linked.length) return linked;
  return incidentsForNode(node, incidents);
}

export function marketCode(node: GraphNode): string | null {
  if (node.type !== "market") return null;
  return String(node.meta.code ?? node.id.replace(/^market:/, ""));
}

export function edgeVisualWeight(weight: number): number {
  const value = Number.isFinite(weight) && weight > 0 ? weight : 1;
  return Math.max(0.8, Math.min(1 + Math.log2(value), 4));
}
