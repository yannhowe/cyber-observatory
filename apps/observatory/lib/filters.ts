import type { FilterState, Incident } from "./types";

export const EMPTY_FILTERS: FilterState = {
  query: "",
  markets: [],
  sectors: [],
  eventTypes: [],
  severities: [],
  confidences: [],
};

export function matchesFilters(incident: Incident, filters: FilterState) {
  if (filters.markets.length && !incident.markets.some((market) => filters.markets.includes(market))) {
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
  if (filters.query.trim()) {
    const haystack = [
      incident.name,
      incident.summary,
      incident.id,
      ...incident.markets,
      ...incident.sectors,
      ...incident.eventTypes,
      ...incident.sources.map((source) => `${source.title} ${source.publisher}`),
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(filters.query.trim().toLowerCase())) return false;
  }
  return true;
}

export function applyFilters(incidents: Incident[], filters: FilterState) {
  return incidents.filter((incident) => matchesFilters(incident, filters));
}

export function uniqueSorted(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}
