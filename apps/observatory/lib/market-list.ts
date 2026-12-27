import type { Incident, Market } from "./types";

export function incidentsForMarket(incidents: Incident[], marketCode: string) {
  return incidents
    .filter((incident) => incident.markets.includes(marketCode))
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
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
