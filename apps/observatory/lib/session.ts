import { EMPTY_FILTERS, withPlaybackClock } from "./filters";
import { DEFAULT_REGION, parseRegion, regionAllowsMarket } from "./region";
import type { FilterState, SessionState } from "./types";
import { DEFAULT_VIEW, parseView } from "./view";

export const SESSION_KEY = "observatory-session-v2";
export const LEGACY_SESSION_KEY = "observatory-session";
export { DEFAULT_VIEW, parseView };

function list(value: string | null) {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 40);
}

export function defaultSession(): SessionState {
  return {
    view: DEFAULT_VIEW,
    filters: { ...EMPTY_FILTERS },
    incidentId: "",
  };
}

export function parseSessionParams(params: URLSearchParams, fallback = defaultSession()): SessionState {
  const filters: FilterState = {
    query: params.get("q") ?? fallback.filters.query,
    markets: params.has("location") ? list(params.get("location")) : fallback.filters.markets,
    sectors: params.has("industry") ? list(params.get("industry")) : fallback.filters.sectors,
    eventTypes: params.has("event") ? list(params.get("event")) : fallback.filters.eventTypes,
    severities: params.has("severity") ? list(params.get("severity")) : fallback.filters.severities,
    confidences: params.has("confidence") ? list(params.get("confidence")) : fallback.filters.confidences,
    from: params.get("from") ?? fallback.filters.from,
    to: params.get("to") ?? params.get("asOf") ?? params.get("playbackDate") ?? fallback.filters.to,
    asOf: params.get("asOf") ?? params.get("playbackDate") ?? params.get("to") ?? fallback.filters.asOf,
    playbackDate:
      params.get("playbackDate") ?? params.get("asOf") ?? params.get("to") ?? fallback.filters.playbackDate,
    industry: params.has("industry") ? list(params.get("industry")) : fallback.filters.industry,
    location: params.has("location") ? list(params.get("location")) : fallback.filters.location,
    region: params.has("region") ? parseRegion(params.get("region")) : fallback.filters.region || DEFAULT_REGION,
    controlCategories: params.has("control")
      ? list(params.get("control"))
      : fallback.filters.controlCategories ?? [],
  };
  filters.sectors = filters.industry.length ? filters.industry : filters.sectors;
  filters.markets = filters.location.length ? filters.location : filters.markets;
  filters.industry = filters.sectors;
  filters.location = filters.markets;
  filters.location = filters.location.filter((code) => regionAllowsMarket(code, filters.region));
  filters.markets = filters.location;
  return {
    view: params.has("view") ? parseView(params.get("view")) : fallback.view,
    filters: withPlaybackClock(filters),
    incidentId: params.get("incident") ?? fallback.incidentId,
  };
}

export function sessionToParams(session: SessionState) {
  const params = new URLSearchParams();
  if (session.view !== DEFAULT_VIEW) params.set("view", session.view);
  if (session.filters.query) params.set("q", session.filters.query);
  if (session.filters.markets.length) params.set("location", session.filters.markets.join(","));
  if (session.filters.region === "global") params.set("region", "global");
  if (session.filters.sectors.length) params.set("industry", session.filters.sectors.join(","));
  if (session.filters.eventTypes.length) params.set("event", session.filters.eventTypes.join(","));
  if (session.filters.severities.length) params.set("severity", session.filters.severities.join(","));
  if (session.filters.controlCategories?.length) {
    params.set("control", session.filters.controlCategories.join(","));
  }
  if (session.filters.confidences.length) params.set("confidence", session.filters.confidences.join(","));
  if (session.filters.from) params.set("from", session.filters.from);
  if (session.filters.to) params.set("to", session.filters.to);
  if (session.filters.asOf) params.set("asOf", session.filters.asOf);
  if (session.filters.playbackDate) params.set("playbackDate", session.filters.playbackDate);
  if (session.incidentId) params.set("incident", session.incidentId);
  return params;
}

function withoutStoredDateWindow(session: SessionState): SessionState {
  return {
    ...session,
    filters: {
      ...session.filters,
      from: "",
      to: "",
      asOf: "",
      playbackDate: "",
    },
  };
}

function parseStoredSession(raw: string, dropDateWindow: boolean): SessionState {
  const parsed = JSON.parse(raw) as SessionState;
  const params = sessionToParams({ ...defaultSession(), ...parsed, filters: parsed.filters ?? defaultSession().filters });
  if (parsed.view) params.set("view", parsed.view);
  const session = parseSessionParams(params, defaultSession());
  return dropDateWindow ? withoutStoredDateWindow(session) : session;
}

export function readStoredSession(): SessionState | null {
  try {
    const current = window.localStorage.getItem(SESSION_KEY);
    if (current) return parseStoredSession(current, false);
    const legacy = window.localStorage.getItem(LEGACY_SESSION_KEY);
    if (!legacy) return null;
    return parseStoredSession(legacy, true);
  } catch {
    return null;
  }
}

export function writeStoredSession(session: SessionState) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function readInitialSession(): SessionState {
  const stored = readStoredSession() ?? defaultSession();
  const params = new URLSearchParams(window.location.search);
  const migratingLegacy =
    !window.localStorage.getItem(SESSION_KEY) && Boolean(window.localStorage.getItem(LEGACY_SESSION_KEY));
  if (migratingLegacy) {
    params.delete("from");
    params.delete("to");
    params.delete("asOf");
    params.delete("playbackDate");
  }
  if ([...params.keys()].length === 0) return stored;
  return parseSessionParams(params, stored);
}

export function writeSessionUrl(session: SessionState) {
  const params = sessionToParams(session);
  const query = params.toString();
  const next = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", next);
}

export function shareableUrl(session: SessionState) {
  const params = sessionToParams(session);
  const query = params.toString();
  return `${window.location.origin}${window.location.pathname}${query ? `?${query}` : ""}`;
}
