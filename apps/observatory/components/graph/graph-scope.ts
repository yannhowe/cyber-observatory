export type GraphScope = "focused" | "top100" | "all";

export const FOCUSED_NODE_LIMIT = 36;
export const TOP100_NODE_LIMIT = 100;

export type ScopeNode = {
  id: string;
  type: string;
  label: string;
  meta: Record<string, unknown>;
};

export type ScopeEdge = {
  source: string;
  target: string;
  type: string;
  weight: number;
};

export type ScopeGraph = {
  nodes: ScopeNode[];
  edges: ScopeEdge[];
};

const HUB_TYPES = new Set(["market", "sector", "actor", "campaign", "eventType"]);

function nodeLimit(scope: GraphScope): number | null {
  if (scope === "focused") return FOCUSED_NODE_LIMIT;
  if (scope === "top100") return TOP100_NODE_LIMIT;
  return null;
}

function occurredAtMs(node: ScopeNode): number {
  const occurredAt = node.meta.occurredAt;
  if (typeof occurredAt !== "string") return 0;
  const parsed = Date.parse(occurredAt);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function graphDegrees(graph: ScopeGraph): Map<string, number> {
  const map = new Map<string, number>();
  for (const node of graph.nodes) map.set(node.id, 0);
  for (const edge of graph.edges) {
    map.set(edge.source, (map.get(edge.source) ?? 0) + 1);
    map.set(edge.target, (map.get(edge.target) ?? 0) + 1);
  }
  return map;
}

export function recencyByNode(graph: ScopeGraph): Map<string, number> {
  const recency = new Map<string, number>();
  for (const node of graph.nodes) recency.set(node.id, occurredAtMs(node));
  for (const edge of graph.edges) {
    const source = recency.get(edge.source) ?? 0;
    const target = recency.get(edge.target) ?? 0;
    if (source > target) recency.set(edge.target, source);
    if (target > source) recency.set(edge.source, target);
  }
  return recency;
}

function compareNodes(
  left: ScopeNode,
  right: ScopeNode,
  degree: Map<string, number>,
  recency: Map<string, number>,
): number {
  const hubDelta = Number(HUB_TYPES.has(right.type)) - Number(HUB_TYPES.has(left.type));
  if (hubDelta) return hubDelta;
  const degreeDelta = (degree.get(right.id) ?? 0) - (degree.get(left.id) ?? 0);
  if (degreeDelta) return degreeDelta;
  const recencyDelta = (recency.get(right.id) ?? 0) - (recency.get(left.id) ?? 0);
  if (recencyDelta) return recencyDelta;
  return left.id.localeCompare(right.id);
}

function neighborsOf(graph: ScopeGraph, seeds: Set<string>): ScopeNode[] {
  const ids = new Set<string>();
  for (const edge of graph.edges) {
    if (seeds.has(edge.source) && !seeds.has(edge.target)) ids.add(edge.target);
    if (seeds.has(edge.target) && !seeds.has(edge.source)) ids.add(edge.source);
  }
  return graph.nodes.filter((node) => ids.has(node.id));
}

export function sliceGraphByScope(graph: ScopeGraph, scope: GraphScope): ScopeGraph {
  const limit = nodeLimit(scope);
  if (limit == null || graph.nodes.length <= limit) return graph;

  const degree = graphDegrees(graph);
  const recency = recencyByNode(graph);
  const ranked = [...graph.nodes].sort((left, right) => compareNodes(left, right, degree, recency));
  const keep = new Set<string>();
  const hubBudget = Math.max(8, Math.round(limit * 0.35));

  for (const node of ranked) {
    if (keep.size >= hubBudget) break;
    if (HUB_TYPES.has(node.type) || (degree.get(node.id) ?? 0) > 1) keep.add(node.id);
  }
  if (!keep.size) {
    for (const node of ranked.slice(0, Math.min(limit, ranked.length))) keep.add(node.id);
  }

  const neighbors = neighborsOf(graph, keep).sort((left, right) => compareNodes(left, right, degree, recency));
  for (const node of neighbors) {
    if (keep.size >= limit) break;
    keep.add(node.id);
  }
  for (const node of ranked) {
    if (keep.size >= limit) break;
    keep.add(node.id);
  }

  return {
    nodes: graph.nodes.filter((node) => keep.has(node.id)),
    edges: graph.edges.filter((edge) => keep.has(edge.source) && keep.has(edge.target)),
  };
}

export function graphScopeLabel(scope: GraphScope): string {
  if (scope === "focused") return "Focused";
  if (scope === "top100") return "Top 100";
  return "All";
}
