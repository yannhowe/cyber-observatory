import { controlCategoryLabel } from "./controlCategories";
import markets from "../public/data/markets.json" with { type: "json" };
import type { Incident, Market } from "./types";

const MARKET_ROWS = markets as Market[];

export const MARKET_NAME_BY_CODE: Record<string, string> = Object.fromEntries(
  MARKET_ROWS.map((market) => [market.code, market.name]),
);

export const MARKET_CODE_SET = new Set(MARKET_ROWS.map((market) => market.code.toUpperCase()));

export function searchTokens(query: string) {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

export function marketName(code: string) {
  return MARKET_NAME_BY_CODE[code] || code;
}

export function marketNames(codes: string[] | undefined) {
  return (codes ?? []).map((code) => marketName(code));
}

export function isMarketCodeToken(token: string) {
  return /^[a-z]{2}$/.test(token) && MARKET_CODE_SET.has(token.toUpperCase());
}

function wholeTokenMatch(haystack: string, token: string) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(haystack);
}

export function matchesSearchQuery(
  haystack: string,
  query: string,
  options: { marketCodes?: string[] } = {},
) {
  const tokens = searchTokens(query);
  if (!tokens.length) return true;
  const text = haystack.toLowerCase();
  const codes = new Set((options.marketCodes ?? []).map((code) => code.toLowerCase()));
  return tokens.every((token) => {
    if (isMarketCodeToken(token)) {
      if (codes.size) return codes.has(token);
      return wholeTokenMatch(text, token);
    }
    return text.includes(token);
  });
}

export function incidentSearchHaystack(incident: Incident) {
  return [
    incident.incidentCode,
    incident.name,
    incident.id,
    incident.summary,
    ...incident.markets,
    ...marketNames(incident.markets),
    ...incident.sectors,
    ...incident.eventTypes,
    ...incident.sources.flatMap((source) => [source.reportCode, source.title, source.publisher]),
    ...incident.citations.map((citation) => citation.reportCode),
    ...incident.actors,
    ...incident.cves,
    ...incident.taxonomy.map((term) => `${term.id} ${term.label}`),
    incident.technicalDetails?.initialAccess ?? "",
    incident.technicalDetails?.malwareFamily ?? "",
    incident.technicalDetails?.affectedSystems.join(" ") ?? "",
    ...(incident.controlCategories ?? []),
    ...(incident.controlCategories ?? []).map((id) => controlCategoryLabel(id)),
    ...(incident.organisations ?? []).map((org) => org.name),
  ]
    .filter(Boolean)
    .join(" ");
}

export function incidentMatchesSearch(incident: Incident, query: string) {
  return matchesSearchQuery(incidentSearchHaystack(incident), query, { marketCodes: incident.markets });
}

export function paletteIncidentValue(incident: Incident) {
  return `${incident.id} ${incidentSearchHaystack(incident)}`;
}

export function paletteIncidentKeywords(incident: Incident) {
  return [...incident.markets, ...marketNames(incident.markets)];
}

export function commandTokenFilter(value: string, search: string, keywords?: string[]) {
  const keywordList = keywords ?? [];
  const marketCodes = keywordList.filter((keyword) => /^[A-Za-z]{2}$/.test(keyword));
  const haystack = [value, ...keywordList].join(" ");
  return matchesSearchQuery(haystack, search, marketCodes.length ? { marketCodes } : {}) ? 1 : 0;
}

export function directoryRowMarketCodes(row: Record<string, unknown>) {
  const incident = row.incident;
  if (incident && typeof incident === "object" && Array.isArray((incident as Incident).markets)) {
    return (incident as Incident).markets;
  }
  if (typeof row.markets === "string") {
    return row.markets
      .split(/[^A-Za-z]+/)
      .map((part) => part.toUpperCase())
      .filter((part) => MARKET_CODE_SET.has(part));
  }
  return [];
}

export function directoryRowSearchText(row: Record<string, unknown>) {
  const fields = Object.values(row)
    .filter((value) => value != null && typeof value !== "object")
    .join(" ");
  const names = marketNames(directoryRowMarketCodes(row)).join(" ");
  return `${fields} ${names}`.trim();
}
