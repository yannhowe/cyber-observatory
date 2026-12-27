import { DEFAULT_REGION, incidentInScope } from "./region";
import { incidentMatchesSearch } from "./search";
import type { FilterState, Incident } from "./types";

export const EMPTY_FILTERS: FilterState = {
  query: "",
  markets: [],
  sectors: [],
  eventTypes: [],
  severities: [],
  confidences: [],
  from: "",
  to: "",
  asOf: "",
  playbackDate: "",
  industry: [],
  location: [],
  region: DEFAULT_REGION,
  controlCategories: [],
};

export function withPlaybackClock(
  filters: FilterState,
  clock: { from?: string; to?: string; playing?: boolean } = {},
): FilterState {
  const from = clock.from ?? filters.from;
  const to = clock.to ?? filters.to;
  const playhead = to || filters.playbackDate || filters.asOf;
  return {
    ...filters,
    from,
    to: playhead,
    asOf: playhead,
    playbackDate: playhead,
    industry: filters.sectors,
    location: filters.markets,
    sectors: filters.sectors,
    markets: filters.markets,
    region: filters.region || DEFAULT_REGION,
  };
}

export function matchesFilters(incident: Incident, filters: FilterState) {
  const playhead = filters.playbackDate || filters.asOf || filters.to;
  if (filters.from && incident.occurredAt < filters.from) return false;
  if (playhead && incident.occurredAt > playhead) return false;
  if (!incidentInScope(incident, filters)) {
    return false;
  }
  if (filters.sectors.length && !incident.sectors.some((sector) => filters.sectors.includes(sector))) {
    return false;
  }
  if (
    filters.eventTypes.length &&
    !incident.eventTypes.some((eventType) => filters.eventTypes.includes(eventType))
  ) {
    return false;
  }
  if (filters.severities.length) {
    const severity = incident.severity || "unspecified";
    if (!filters.severities.includes(severity)) return false;
  }
  if (filters.confidences.length && !filters.confidences.includes(incident.confidence || "unspecified")) {
    return false;
  }
  if (filters.controlCategories?.length) {
    const recorded = incident.controlCategories ?? [];
    const matches = filters.controlCategories.some((value) =>
      value === "unclassified" ? recorded.length === 0 : recorded.includes(value),
    );
    if (!matches) return false;
  }
  if (filters.query.trim() && !incidentMatchesSearch(incident, filters.query)) {
    return false;
  }
  return true;
}

export function applyFilters(incidents: Incident[], filters: FilterState) {
  return incidents.filter((incident) => matchesFilters(incident, filters));
}

export function uniqueSorted(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function dateBounds(incidents: Incident[]) {
  const dates = incidents.map((incident) => incident.occurredAt).filter(Boolean).sort();
  return {
    min: dates[0] ?? "",
    max: dates.at(-1) ?? "",
  };
}
