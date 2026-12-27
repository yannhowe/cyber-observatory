import { EMPTY_FILTERS, withPlaybackClock } from "./filters";
import type { Baseline, FilterState, Persona, PresetView, SessionState } from "./types";

export const SESSION_KEY = "observatory-session";

const VIEWS: PresetView[] = ["overview", "map", "graph", "explorer", "brief"];
const PERSONAS: Persona[] = ["analyst", "cloud-se", "customer"];
const BASELINES: Baseline[] = ["peer", "global"];

function list(value: string | null) {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 40);
}

function one<T extends string>(value: string | null, allowed: T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function defaultSession(): SessionState {
  return {
    view: "map",
    persona: "analyst",
    baseline: "peer",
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
  };
  filters.sectors = filters.industry.length ? filters.industry : filters.sectors;
  filters.markets = filters.location.length ? filters.location : filters.markets;
  filters.industry = filters.sectors;
  filters.location = filters.markets;
  return {
    view: one(params.get("view"), VIEWS, fallback.view),
    persona: one(params.get("persona"), PERSONAS, fallback.persona),
    baseline: one(params.get("baseline"), BASELINES, fallback.baseline),
    filters: withPlaybackClock(filters),
    incidentId: params.get("incident") ?? fallback.incidentId,
  };
}

export function sessionToParams(session: SessionState) {
  const params = new URLSearchParams();
  if (session.view !== "map") params.set("view", session.view);
  if (session.persona !== "analyst") params.set("persona", session.persona);
  if (session.baseline !== "peer") params.set("baseline", session.baseline);
  if (session.filters.query) params.set("q", session.filters.query);
  if (session.filters.markets.length) params.set("location", session.filters.markets.join(","));
  if (session.filters.sectors.length) params.set("industry", session.filters.sectors.join(","));
  if (session.filters.eventTypes.length) params.set("event", session.filters.eventTypes.join(","));
  if (session.filters.severities.length) params.set("severity", session.filters.severities.join(","));
  if (session.filters.confidences.length) params.set("confidence", session.filters.confidences.join(","));
  if (session.filters.from) params.set("from", session.filters.from);
  if (session.filters.to) params.set("to", session.filters.to);
  if (session.filters.asOf) params.set("asOf", session.filters.asOf);
  if (session.filters.playbackDate) params.set("playbackDate", session.filters.playbackDate);
  if (session.incidentId) params.set("incident", session.incidentId);
  return params;
}

export function readStoredSession(): SessionState | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionState;
    return parseSessionParams(sessionToParams(parsed), defaultSession());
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
