import type { Incident, Market } from "./types";

function byLatest(a: Incident, b: Incident) {
  return b.occurredAt.localeCompare(a.occurredAt) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
}

export function incidentsForMarket(incidents: Incident[], marketCode: string) {
  return incidents.filter((incident) => incident.markets.includes(marketCode)).sort(byLatest);
}

export function incidentsForIds(incidents: Incident[], ids: string[]) {
  const wanted = new Set(ids);
  return incidents.filter((incident) => wanted.has(incident.id)).sort(byLatest);
}

export function marketDisplayName(markets: Market[], code: string) {
  return markets.find((market) => market.code === code)?.name || code;
}

export function marketIncidentCountLabel(count: number) {
  return `${count} incident${count === 1 ? "" : "s"}`;
}

export function marketListTitle(name: string, count: number) {
  return `${name} · ${marketIncidentCountLabel(count)}`;
}

export function marketBackLabel(name: string, count: number) {
  return `Back to ${name} (${count})`;
}
