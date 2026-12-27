import type { GraphData } from "@/lib/types";
import { degrees } from "./graphModel";

const RING: Record<string, number> = {
  actor: 0.16,
  campaign: 0.24,
  incident: 0.38,
  organisation: 0.56,
  sector: 0.72,
  taxonomy: 0.66,
  cve: 0.62,
  eventType: 0.84,
  controlCategory: 0.9,
  market: 0.98,
  source: 1.12,
};

export function layoutGraph(graph: GraphData): Map<string, { x: number; y: number }> {
  const groups = new Map<string, string[]>();
  for (const node of graph.nodes) {
    const list = groups.get(node.type) ?? [];
    list.push(node.id);
    groups.set(node.type, list);
  }
  const degree = degrees(graph);
  const positions = new Map<string, { x: number; y: number }>();
  [...groups.keys()].sort().forEach((type, typeIndex) => {
    const ids = (groups.get(type) ?? []).sort(
      (a, b) => (degree.get(b) ?? 0) - (degree.get(a) ?? 0) || a.localeCompare(b),
    );
    const radius = RING[type] ?? 0.5 + (typeIndex % 4) * 0.08;
    const twist = (typeIndex * Math.PI) / 8;
    ids.forEach((id, index) => {
      const angle = twist + (index / Math.max(ids.length, 1)) * Math.PI * 2;
      positions.set(id, { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
    });
  });
  return positions;
}

export function lerp(from: number, to: number, t: number) {
  return from + (to - from) * t;
}
