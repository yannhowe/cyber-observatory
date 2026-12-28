import jpacMarkets from "./jpac-markets.json" with { type: "json" };
import type { FilterState, Incident, Market, RegionScope } from "./types";

export const JPAC_MARKET_CODES: readonly string[] = jpacMarkets;
export const JPAC_MARKET_SET = new Set(JPAC_MARKET_CODES);
export const DEFAULT_REGION: RegionScope = "jpac";

export function parseRegion(_value?: string | null): RegionScope {
  return DEFAULT_REGION;
}

export function isJpacMarket(code: string) {
  return JPAC_MARKET_SET.has(code);
}

export function regionAllowsMarket(code: string, _region?: RegionScope) {
  return isJpacMarket(code);
}

export function selectedLocations(filters: FilterState) {
  return filters.location.length ? filters.location : filters.markets;
}

/** Market codes that currently constrain incidents. Always a JPAC subset. */
export function activeMarketCodes(filters: FilterState): string[] {
  const selected = selectedLocations(filters).filter((code) => isJpacMarket(code));
  if (selected.length) return selected;
  return [...JPAC_MARKET_CODES];
}

export function incidentInScope(incident: Pick<Incident, "markets">, filters: FilterState) {
  const allowed = new Set(activeMarketCodes(filters));
  return incident.markets.some((market) => allowed.has(market));
}

export function visibleMarkets(markets: Market[], _filters?: FilterState) {
  return markets.filter((market) => isJpacMarket(market.code));
}

export function visibleIncidentMarkets(incidentMarkets: string[], _filters?: FilterState) {
  return incidentMarkets.filter((code) => isJpacMarket(code));
}

export function locationCaption(filters: FilterState) {
  const selected = selectedLocations(filters);
  if (selected.length) return selected.join(", ");
  return "JAPAC";
}
