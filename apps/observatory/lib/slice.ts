import { UNCLASSIFIED_CONTROL } from "./controlCategories";
import {
  countBy,
  monthlyStacked,
  sankeyGraph,
  scopedCountryIncidents,
  scopedIncidents,
  type SankeyMode,
  type StackMode,
} from "../components/charts/chartModel";
import type { FilterState, Incident } from "./types";

export function resolveSliceMembers(
  token: string,
  incidents: Incident[],
  filters: FilterState,
  options: { stack: StackMode; sankey: SankeyMode; unclassified: boolean; from?: string; to?: string; topN?: number },
): string[] | null {
  const slice = token.trim();
  if (!slice) return null;
  if (slice.startsWith("ids:")) {
    const ids = slice
      .slice(4)
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    return ids.length ? ids : null;
  }

  const peer = scopedIncidents(incidents, filters);
  const countryPeer = scopedCountryIncidents(incidents, filters);
  const topN = options.topN ?? 8;

  if (slice.startsWith("month:")) {
    const month = slice.slice(6);
    const stacked = monthlyStacked(options.stack === "country" ? countryPeer : peer, options.stack, {
      from: options.from,
      to: options.to,
    });
    return stacked.rows.find((row) => row.month === month)?.members ?? [];
  }

  if (slice.startsWith("stack:")) {
    const [, month, category] = slice.split(":");
    const stacked = monthlyStacked(options.stack === "country" ? countryPeer : peer, options.stack, {
      from: options.from,
      to: options.to,
    });
    const row = stacked.rows.find((item) => item.month === month);
    if (!row) return [];
    if (!category) return row.members;
    return row.parts[category]?.members ?? [];
  }

  if (slice.startsWith("bar:")) {
    const [, kind, ...rest] = slice.split(":");
    const key = rest.join(":");
    const marks =
      kind === "countries"
        ? countBy(countryPeer, (incident) => incident.markets)
        : kind === "industries"
          ? countBy(peer, (incident) => incident.sectors)
          : kind === "events" || kind === "attack-types"
            ? countBy(peer, (incident) => incident.eventTypes)
            : kind === "control-categories"
              ? countBy(peer, (incident) => {
                  const recorded = [...new Set((incident.controlCategories ?? []).map((value) => value.trim()).filter(Boolean))];
                  return recorded.length ? recorded : [UNCLASSIFIED_CONTROL];
                })
              : kind === "actors"
                ? countBy(peer, (incident) => incident.actors, "").filter((mark) => mark.key)
                : [];
    return marks.find((mark) => mark.key === key)?.members ?? [];
  }

  if (slice.startsWith("sankey:") || slice.startsWith("link:")) {
    const graph = sankeyGraph(countryPeer, options.sankey, {
      includeUnclassified: options.unclassified,
      topN,
    });
    if (slice.startsWith("sankey:")) {
      const name = slice.slice(7);
      return graph.nodes.find((node) => node.name === name)?.members ?? [];
    }
    const [source, target] = slice.slice(5).split("|");
    return graph.links.find((link) => link.source === source && link.target === target)?.members ?? [];
  }

  return null;
}
