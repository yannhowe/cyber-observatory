import type { FilterState, Incident, TimelineData } from "@/lib/types";
import { applyFilters } from "@/lib/filters";
import { industryValues, locationValues } from "./observatoryTime";

export type CountMark = {
  key: string;
  label: string;
  count: number;
  members: string[];
};

export type HeatCell = {
  sector: string;
  technique: string;
  techniqueLabel: string;
  count: number;
  members: string[];
};

export function scopedIncidents(incidents: Incident[], filters: FilterState) {
  const industry = industryValues(filters);
  const location = locationValues(filters);
  return applyFilters(incidents, {
    ...filters,
    sectors: industry.length ? industry : filters.sectors,
    markets: location.length ? location : filters.markets,
    industry,
    location,
  });
}

export function industryBaseline(incidents: Incident[], filters: FilterState) {
  const industry = industryValues(filters);
  return applyFilters(incidents, {
    ...filters,
    markets: [],
    location: [],
    sectors: industry,
    industry,
  });
}

export function velocitySeries(
  incidents: Incident[],
  timeline: TimelineData,
  granularity: "day" | "month",
): CountMark[] {
  const visible = new Set(incidents.map((incident) => incident.id));
  const groups = new Map<string, string[]>();
  const source = timeline.buckets.length
    ? timeline.buckets.flatMap((bucket) =>
        bucket.incidentIds.filter((id) => visible.has(id)).map((id) => ({ date: bucket.date, id })),
      )
    : incidents.filter((incident) => incident.occurredAt).map((incident) => ({ date: incident.occurredAt, id: incident.id }));

  for (const row of source) {
    const key = granularity === "month" ? row.date.slice(0, 7) : row.date;
    const list = groups.get(key) ?? [];
    if (!list.includes(row.id)) list.push(row.id);
    groups.set(key, list);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, members]) => ({ key, label: key, count: members.length, members }));
}

export function sparkSeries(marks: CountMark[]) {
  return marks.map((mark) => mark.count);
}

export function distribution(incidents: Incident[], field: "severity" | "confidence"): CountMark[] {
  const groups = new Map<string, string[]>();
  for (const incident of incidents) {
    const raw = field === "severity" ? incident.severity : incident.confidence;
    const key = raw?.trim() || "unspecified";
    const list = groups.get(key) ?? [];
    list.push(incident.id);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([key, members]) => ({ key, label: key, count: members.length, members }));
}

export function sectorTechniqueHeatmap(incidents: Incident[]) {
  const sectors = new Set<string>();
  const techniques = new Map<string, string>();
  const cells = new Map<string, HeatCell>();

  for (const incident of incidents) {
    if (!incident.taxonomy.length) continue;
    const incidentSectors = incident.sectors.length ? incident.sectors : ["unknown"];
    for (const sector of incidentSectors) {
      sectors.add(sector);
      for (const term of incident.taxonomy) {
        techniques.set(term.id, term.label || term.id);
        const key = `${sector}||${term.id}`;
        const current = cells.get(key) ?? {
          sector,
          technique: term.id,
          techniqueLabel: term.label || term.id,
          count: 0,
          members: [],
        };
        if (!current.members.includes(incident.id)) {
          current.members.push(incident.id);
          current.count = current.members.length;
        }
        cells.set(key, current);
      }
    }
  }

  return {
    sectors: [...sectors].sort(),
    techniques: [...techniques.entries()]
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    cells: [...cells.values()],
  };
}

export function hasTechniqueData(incidents: Incident[]) {
  return incidents.some((incident) => incident.taxonomy.length > 0);
}

export function alignMarks(peer: CountMark[], baseline: CountMark[]) {
  const keys = [...new Set([...peer.map((mark) => mark.key), ...baseline.map((mark) => mark.key)])].sort();
  const peerMap = new Map(peer.map((mark) => [mark.key, mark]));
  const baseMap = new Map(baseline.map((mark) => [mark.key, mark]));
  return keys.map((key) => ({
    key,
    peer: peerMap.get(key)?.count ?? 0,
    baseline: baseMap.get(key)?.count ?? 0,
    members: peerMap.get(key)?.members ?? [],
  }));
}
