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

const HUB_TYPES = new Set([
  "market",
  "sector",
  "actor",
  "campaign",
  "eventType",
  "organisation",
  "controlCategory",
]);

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

export function graphWeightedDegrees(graph: ScopeGraph): Map<string, number> {
  const map = new Map<string, number>();
  for (const node of graph.nodes) map.set(node.id, 0);
  for (const edge of graph.edges) {
    const weight = Number.isFinite(edge.weight) && edge.weight > 0 ? edge.weight : 1;
    map.set(edge.source, (map.get(edge.source) ?? 0) + weight);
    map.set(edge.target, (map.get(edge.target) ?? 0) + weight);
  }
  return map;
}

export function neighborCategoryCounts(graph: ScopeGraph): Map<string, number> {
  const types = new Map(graph.nodes.map((node) => [node.id, node.type]));
  const neighbors = new Map<string, Set<string>>();
  for (const node of graph.nodes) neighbors.set(node.id, new Set());
  for (const edge of graph.edges) {
    const sourceType = types.get(edge.target);
    const targetType = types.get(edge.source);
    if (sourceType) neighbors.get(edge.source)?.add(sourceType);
    if (targetType) neighbors.get(edge.target)?.add(targetType);
  }
  const counts = new Map<string, number>();
  for (const [id, set] of neighbors) counts.set(id, set.size);
  return counts;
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
  weighted: Map<string, number>,
  categories: Map<string, number>,
  recency: Map<string, number>,
): number {
  const hubDelta = Number(HUB_TYPES.has(right.type)) - Number(HUB_TYPES.has(left.type));
  if (hubDelta) return hubDelta;
  const categoryDelta = (categories.get(right.id) ?? 0) - (categories.get(left.id) ?? 0);
  if (categoryDelta) return categoryDelta;
  const weightDelta = (weighted.get(right.id) ?? 0) - (weighted.get(left.id) ?? 0);
  if (weightDelta) return weightDelta;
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

function connectedSlice(graph: ScopeGraph, keep: Set<string>): ScopeGraph {
  const nodes = graph.nodes.filter((node) => keep.has(node.id));
  const edges = graph.edges.filter((edge) => keep.has(edge.source) && keep.has(edge.target));
  if (!edges.length) return { nodes, edges };
  const degree = graphDegrees({ nodes, edges });
  const connected = nodes.filter((node) => (degree.get(node.id) ?? 0) > 0);
  const ids = new Set(connected.map((node) => node.id));
  return {
    nodes: connected,
    edges: edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target)),
  };
}

export function sliceGraphByScope(graph: ScopeGraph, scope: GraphScope): ScopeGraph {
  const limit = nodeLimit(scope);
  if (limit == null || graph.nodes.length <= limit) return graph;

  const degree = graphDegrees(graph);
  const weighted = graphWeightedDegrees(graph);
  const categories = neighborCategoryCounts(graph);
  const recency = recencyByNode(graph);
  const ranked = [...graph.nodes].sort((left, right) =>
    compareNodes(left, right, degree, weighted, categories, recency),
  );
  const keep = new Set<string>();
  const hubBudget = Math.max(8, Math.round(limit * 0.35));
  const presentHubTypes = [...HUB_TYPES].filter((type) =>
    ranked.some((node) => node.type === type && (degree.get(node.id) ?? 0) > 0),
  );

  const typeCap = Math.max(2, Math.round(hubBudget / Math.max(presentHubTypes.length, 1)));
  const sliceTypeCap = Math.max(4, Math.round(limit * 0.28));
  const keptByType = new Map<string, number>();
  const remember = (node: ScopeNode) => {
    if (keep.has(node.id)) return;
    keep.add(node.id);
    keptByType.set(node.type, (keptByType.get(node.type) ?? 0) + 1);
  };
  const underSliceCap = (node: ScopeNode) =>
    node.type === "incident" || (keptByType.get(node.type) ?? 0) < sliceTypeCap;

  for (const type of presentHubTypes) {
    if (keep.size >= hubBudget) break;
    const hub = ranked.find((node) => node.type === type && (degree.get(node.id) ?? 0) > 0);
    if (hub) remember(hub);
  }
  for (const node of ranked) {
    if (keep.size >= hubBudget) break;
    if (!(HUB_TYPES.has(node.type) || (degree.get(node.id) ?? 0) > 1)) continue;
    if (HUB_TYPES.has(node.type) && (keptByType.get(node.type) ?? 0) >= typeCap) continue;
    remember(node);
  }
  if (!keep.size) {
    for (const node of ranked.slice(0, Math.min(limit, ranked.length))) keep.add(node.id);
  }

  const neighbors = neighborsOf(graph, keep).sort((left, right) =>
    compareNodes(left, right, degree, weighted, categories, recency),
  );
  const incidentSlots = graph.nodes.some((node) => node.type === "incident")
    ? Math.max(6, Math.round(limit * 0.3))
    : 0;
  const neighborLimit = Math.max(keep.size, limit - incidentSlots);
  for (const node of neighbors) {
    if (keep.size >= neighborLimit) break;
    if (!underSliceCap(node)) continue;
    remember(node);
  }
  const recentIncidents = graph.nodes
    .filter((node) => node.type === "incident" && !keep.has(node.id) && (degree.get(node.id) ?? 0) > 0)
    .sort((left, right) => compareNodes(left, right, degree, weighted, categories, recency));
  for (const node of recentIncidents) {
    if (keep.size >= limit) break;
    remember(node);
  }
  for (const node of neighbors) {
    if (keep.size >= limit) break;
    if (!underSliceCap(node)) continue;
    remember(node);
  }
  for (const node of ranked) {
    if (keep.size >= limit) break;
    if ((degree.get(node.id) ?? 0) === 0 && graph.edges.length) continue;
    if (!underSliceCap(node)) continue;
    remember(node);
  }

  return connectedSlice(graph, keep);
}

export function graphScopeLabel(scope: GraphScope): string {
  if (scope === "focused") return "Focused";
  if (scope === "top100") return "Top 100";
  return "All";
}
