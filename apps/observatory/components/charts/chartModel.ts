import type { FilterState, Incident } from "@/lib/types";
import { applyFilters } from "@/lib/filters";
import { visibleIncidentMarkets } from "@/lib/region";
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

export type StackMode = "country" | "industry";

export type StackedMonth = {
  month: string;
  total: number;
  members: string[];
  parts: Record<string, { count: number; members: string[] }>;
};

export type StackedSeries = {
  months: string[];
  categories: string[];
  rows: StackedMonth[];
};

export const STACK_OTHER = "Other";
export const STACK_UNSPECIFIED = "Unspecified";
export const STACK_MULTIPLE = "Multiple";
export const STACK_TOP_N = 8;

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

export function scopedCountryIncidents(incidents: Incident[], filters: FilterState) {
  return scopedIncidents(incidents, filters).map((incident) => ({
    ...incident,
    markets: visibleIncidentMarkets(incident.markets, filters),
  }));
}

export function countBy(
  incidents: Incident[],
  valuesFor: (incident: Incident) => string[],
  emptyLabel = STACK_UNSPECIFIED,
): CountMark[] {
  const groups = new Map<string, string[]>();
  for (const incident of incidents) {
    const values = valuesFor(incident).map((value) => value.trim()).filter(Boolean);
    const keys = values.length ? [...new Set(values)] : [emptyLabel];
    for (const key of keys) {
      const list = groups.get(key) ?? [];
      if (!list.includes(incident.id)) list.push(incident.id);
      groups.set(key, list);
    }
  }
  return [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([key, members]) => ({ key, label: key, count: members.length, members }));
}

export function topMarks(marks: CountMark[], limit = STACK_TOP_N): CountMark[] {
  return marks.filter((mark) => mark.key !== STACK_UNSPECIFIED).slice(0, limit);
}

export function uniqueCount(incidents: Incident[], valuesFor: (incident: Incident) => string[]) {
  return new Set(incidents.flatMap((incident) => valuesFor(incident).map((value) => value.trim()).filter(Boolean))).size;
}

export function monthKeys(from: string, to: string, incidents: Incident[]) {
  const dates = incidents.map((incident) => incident.occurredAt).filter(Boolean).sort();
  const start = (from || dates[0] || "").slice(0, 7);
  const end = (to || dates.at(-1) || "").slice(0, 7);
  if (!start || !end || start > end) return [];
  const keys: string[] = [];
  let year = Number(start.slice(0, 4));
  let month = Number(start.slice(5, 7));
  const endYear = Number(end.slice(0, 4));
  const endMonth = Number(end.slice(5, 7));
  while (year < endYear || (year === endYear && month <= endMonth)) {
    keys.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return keys;
}

export function stackCategory(incident: Incident, mode: StackMode) {
  if (mode === "country") {
    const markets = [...new Set(incident.markets.map((value) => value.trim()).filter(Boolean))];
    if (!markets.length) return STACK_UNSPECIFIED;
    if (markets.length > 1) return STACK_MULTIPLE;
    return markets[0];
  }
  const sectors = [...new Set(incident.sectors.map((value) => value.trim()).filter(Boolean))];
  return sectors[0] || STACK_UNSPECIFIED;
}

export function monthlyStacked(
  incidents: Incident[],
  mode: StackMode,
  options: { from?: string; to?: string; topN?: number } = {},
): StackedSeries {
  const topN = options.topN ?? STACK_TOP_N;
  const months = monthKeys(options.from ?? "", options.to ?? "", incidents);
  const totals = new Map<string, number>();
  const assigned = incidents
    .filter((incident) => incident.occurredAt)
    .map((incident) => {
      const category = stackCategory(incident, mode);
      totals.set(category, (totals.get(category) ?? 0) + 1);
      return { incident, category, month: incident.occurredAt.slice(0, 7) };
    });

  const ranked = [...totals.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key]) => key);
  const named = ranked.filter((key) => key !== STACK_UNSPECIFIED && key !== STACK_MULTIPLE);
  const keep = new Set(named.slice(0, topN));
  if (ranked.includes(STACK_MULTIPLE) && keep.size < topN) keep.add(STACK_MULTIPLE);
  if (ranked.includes(STACK_UNSPECIFIED) && keep.size < topN) keep.add(STACK_UNSPECIFIED);
  const categories = [
    ...named.filter((key) => keep.has(key)),
    ...(keep.has(STACK_MULTIPLE) ? [STACK_MULTIPLE] : []),
    ...(keep.has(STACK_UNSPECIFIED) ? [STACK_UNSPECIFIED] : []),
  ];
  if (ranked.some((key) => !keep.has(key))) categories.push(STACK_OTHER);

  const rows: StackedMonth[] = months.map((month) => ({
    month,
    total: 0,
    members: [],
    parts: Object.fromEntries(categories.map((key) => [key, { count: 0, members: [] as string[] }])),
  }));
  const byMonth = new Map(rows.map((row) => [row.month, row]));

  for (const row of assigned) {
    const bucket = byMonth.get(row.month);
    if (!bucket) continue;
    const key = keep.has(row.category) ? row.category : STACK_OTHER;
    const part = bucket.parts[key] ?? { count: 0, members: [] };
    if (!part.members.includes(row.incident.id)) {
      part.members.push(row.incident.id);
      part.count = part.members.length;
    }
    bucket.parts[key] = part;
    if (!bucket.members.includes(row.incident.id)) {
      bucket.members.push(row.incident.id);
      bucket.total = bucket.members.length;
    }
  }

  return { months, categories, rows };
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
