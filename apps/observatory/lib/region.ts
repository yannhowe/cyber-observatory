import jpacMarkets from "./jpac-markets.json" with { type: "json" };
import type { FilterState, Incident, Market, RegionScope } from "./types";

export const JPAC_MARKET_CODES: readonly string[] = jpacMarkets;
export const JPAC_MARKET_SET = new Set(JPAC_MARKET_CODES);
export const DEFAULT_REGION: RegionScope = "jpac";
export const REGION_SCOPES: RegionScope[] = ["jpac", "global"];

export function parseRegion(value: string | null | undefined): RegionScope {
  return value === "global" ? "global" : DEFAULT_REGION;
}

export function isJpacMarket(code: string) {
  return JPAC_MARKET_SET.has(code);
}

export function regionAllowsMarket(code: string, region: RegionScope) {
  return region === "global" || isJpacMarket(code);
}

export function selectedLocations(filters: FilterState) {
  return filters.location.length ? filters.location : filters.markets;
}

/** Market codes that currently constrain incidents. `null` means every exported market. */
export function activeMarketCodes(filters: FilterState): string[] | null {
  const selected = selectedLocations(filters).filter((code) => regionAllowsMarket(code, filters.region));
  if (selected.length) return selected;
  if (filters.region === "jpac") return [...JPAC_MARKET_CODES];
  return null;
}

export function incidentInScope(incident: Pick<Incident, "markets">, filters: FilterState) {
  const codes = activeMarketCodes(filters);
  if (!codes) return true;
  const allowed = new Set(codes);
  return incident.markets.some((market) => allowed.has(market));
}

export function visibleMarkets(markets: Market[], filters: FilterState) {
  return markets.filter((market) => regionAllowsMarket(market.code, filters.region));
}

export function visibleIncidentMarkets(incidentMarkets: string[], filters: FilterState) {
  return incidentMarkets.filter((code) => regionAllowsMarket(code, filters.region));
}

export function locationCaption(filters: FilterState) {
  const selected = selectedLocations(filters);
  if (selected.length) return selected.join(", ");
  return filters.region === "jpac" ? "JPAC" : "all";
}

export function regionLabel(region: RegionScope) {
  return region === "global" ? "Global" : "JPAC";
}
