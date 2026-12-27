import { EMPTY_FILTERS, withPlaybackClock } from "./filters";
import { DEFAULT_REGION, regionAllowsMarket } from "./region";
import type {
  DirectoryTab,
  DrawerGroupKind,
  DrawerLens,
  FilterState,
  GraphScope,
  PresetView,
  BreakdownMode,
  SankeyMode,
  SessionState,
  SortDirection,
  SpatialSurface,
  StackMode,
} from "./types";
import { DEFAULT_VIEW, parseView } from "./view";

export const SESSION_KEY = "observatory-session-v2";
export const LEGACY_SESSION_KEY = "observatory-session";
export { DEFAULT_VIEW, parseView };

export const DEFAULT_STACK: StackMode = "country";
export const DEFAULT_SANKEY: SankeyMode = "country-industry-event";
export const DEFAULT_BREAKDOWN: BreakdownMode = "countries";
export const DEFAULT_GRAPH_SCOPE: GraphScope = "focused";
export const DEFAULT_DIRECTORY_TAB: DirectoryTab = "incidents";
export const DEFAULT_SPATIAL: SpatialSurface = "both";
export const DEFAULT_GRAPH_TYPES = ["incident", "organisation", "sector", "market", "eventType", "controlCategory"];
export const DEFAULT_DIRECTORY_SORT: Record<DirectoryTab, { column: string; direction: SortDirection }> = {
  incidents: { column: "date", direction: "desc" },
  companies: { column: "name", direction: "asc" },
  adversaries: { column: "name", direction: "asc" },
  reports: { column: "date", direction: "desc" },
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STACK_MODES = new Set<StackMode>(["country", "industry"]);
const BREAKDOWN_MODES = new Set<BreakdownMode>([
  "countries",
  "industries",
  "attack-types",
  "control-categories",
  "actors",
]);
const SANKEY_MODES = new Set<SankeyMode>([
  "country-industry-event",
  "actor-industry-country",
  "country-industry-control",
]);
const GRAPH_SCOPES = new Set<GraphScope>(["focused", "top100", "all"]);
const DIRECTORY_TABS = new Set<DirectoryTab>(["incidents", "companies", "adversaries", "reports"]);
const SPATIAL_SURFACES = new Set<SpatialSurface>(["both", "globe", "map"]);
const SORT_DIRECTIONS = new Set<SortDirection>(["asc", "desc"]);
const GROUP_KINDS = new Set<DrawerGroupKind>(["company", "adversary", "sector", "event", "control"]);

function list(value: string | null) {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 40);
}

function dateValue(value: string | null, fallback: string) {
  if (value == null) return fallback;
  return DATE_RE.test(value) ? value : fallback;
}

function oneOf<T extends string>(value: string | null, allowed: Set<T>, fallback: T): T {
  if (!value) return fallback;
  return allowed.has(value as T) ? (value as T) : fallback;
}

function parseTab(params: URLSearchParams, fallback: PresetView): PresetView {
  if (params.has("tab")) return parseView(params.get("tab"), fallback);
  if (!params.has("view")) return fallback;
  return parseView(params.get("view"), fallback);
}

function parseSpatial(params: URLSearchParams, fallback: SpatialSurface): SpatialSurface {
  const view = params.get("view");
  if (view === "globe" || view === "map") return view;
  if (params.has("spatial")) return oneOf(params.get("spatial"), SPATIAL_SURFACES, fallback);
  return fallback;
}

function sameList(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

/** Clean home session: Overview, JPAC, empty filters, and no open drawer or drill-down. */
export function homeSession(): SessionState {
  return defaultSession();
}

export function defaultSession(): SessionState {
  return {
    view: DEFAULT_VIEW,
    filters: { ...EMPTY_FILTERS },
    incidentId: "",
    spatial: DEFAULT_SPATIAL,
    stack: DEFAULT_STACK,
    sankey: DEFAULT_SANKEY,
    breakdown: DEFAULT_BREAKDOWN,
    unclassified: true,
    slice: "",
    sliceTitle: "",
    graph: DEFAULT_GRAPH_SCOPE,
    node: "",
    graphQuery: "",
    graphTypes: [...DEFAULT_GRAPH_TYPES],
    directoryTab: DEFAULT_DIRECTORY_TAB,
    directoryQuery: "",
    directorySort: DEFAULT_DIRECTORY_SORT.incidents.column,
    directoryDir: DEFAULT_DIRECTORY_SORT.incidents.direction,
    country: "",
    groupKind: "",
    groupKey: "",
    lens: "evidence",
  };
}

export function parseSessionParams(params: URLSearchParams, fallback = defaultSession()): SessionState {
  const filters: FilterState = {
    query: params.has("q") ? (params.get("q") ?? "") : fallback.filters.query,
    markets: params.has("location") ? list(params.get("location")) : fallback.filters.markets,
    sectors: params.has("industry") ? list(params.get("industry")) : fallback.filters.sectors,
    eventTypes: params.has("event") ? list(params.get("event")) : fallback.filters.eventTypes,
    confidences: params.has("confidence") ? list(params.get("confidence")) : fallback.filters.confidences,
    from: params.has("from") ? dateValue(params.get("from"), "") : fallback.filters.from,
    to: params.has("to")
      ? dateValue(params.get("to"), "")
      : params.has("asOf")
        ? dateValue(params.get("asOf"), "")
        : params.has("playbackDate")
          ? dateValue(params.get("playbackDate"), "")
          : fallback.filters.to,
    asOf: params.has("asOf")
      ? dateValue(params.get("asOf"), "")
      : params.has("playbackDate")
        ? dateValue(params.get("playbackDate"), "")
        : params.has("to")
          ? dateValue(params.get("to"), "")
          : fallback.filters.asOf,
    playbackDate: params.has("playbackDate")
      ? dateValue(params.get("playbackDate"), "")
      : params.has("asOf")
        ? dateValue(params.get("asOf"), "")
        : params.has("to")
          ? dateValue(params.get("to"), "")
          : fallback.filters.playbackDate,
    industry: params.has("industry") ? list(params.get("industry")) : fallback.filters.industry,
    location: params.has("location") ? list(params.get("location")) : fallback.filters.location,
    region: DEFAULT_REGION,
    controlCategories: params.has("control")
      ? list(params.get("control"))
      : (fallback.filters.controlCategories ?? []),
  };
  filters.sectors = filters.industry.length ? filters.industry : filters.sectors;
  filters.markets = filters.location.length ? filters.location : filters.markets;
  filters.industry = filters.sectors;
  filters.location = filters.markets;
  filters.location = filters.location.filter((code) => regionAllowsMarket(code, filters.region));
  filters.markets = filters.location;

  const directoryTab = params.has("dir")
    ? oneOf(params.get("dir"), DIRECTORY_TABS, fallback.directoryTab)
    : fallback.directoryTab;
  const defaultSort = DEFAULT_DIRECTORY_SORT[directoryTab];
  const groupKind = params.has("entity")
    ? "company"
    : params.has("actor")
      ? "adversary"
      : params.has("sector")
        ? "sector"
        : params.has("eventNode")
          ? "event"
          : params.has("controlNode")
            ? "control"
            : params.has("group")
            ? oneOf(params.get("group")?.split(":")[0] ?? "", GROUP_KINDS, fallback.groupKind || "company")
            : fallback.groupKind;
  const groupKey = params.has("entity")
    ? (params.get("entity") ?? "").trim()
    : params.has("actor")
      ? (params.get("actor") ?? "").trim()
      : params.has("sector")
        ? (params.get("sector") ?? "").trim()
        : params.has("eventNode")
          ? (params.get("eventNode") ?? "").trim()
          : params.has("controlNode")
            ? (params.get("controlNode") ?? "").trim()
            : params.has("group")
            ? (params.get("group") ?? "").split(":").slice(1).join(":").trim()
            : fallback.groupKey;

  return {
    view: parseTab(params, fallback.view),
    filters: withPlaybackClock(filters),
    incidentId: params.has("incident") ? (params.get("incident") ?? "").trim() : fallback.incidentId,
    spatial: parseSpatial(params, fallback.spatial),
    stack: params.has("stack") ? oneOf(params.get("stack"), STACK_MODES, fallback.stack) : fallback.stack,
    sankey: params.has("sankey") ? oneOf(params.get("sankey"), SANKEY_MODES, fallback.sankey) : fallback.sankey,
    breakdown: params.has("bd") ? oneOf(params.get("bd"), BREAKDOWN_MODES, fallback.breakdown) : fallback.breakdown,
    unclassified: params.has("unclassified")
      ? params.get("unclassified") !== "0" && params.get("unclassified") !== "false"
      : fallback.unclassified,
    slice: params.has("slice") ? (params.get("slice") ?? "").trim() : fallback.slice,
    sliceTitle: params.has("st") ? (params.get("st") ?? "").trim() : fallback.sliceTitle,
    graph: params.has("graph") ? oneOf(params.get("graph"), GRAPH_SCOPES, fallback.graph) : fallback.graph,
    node: params.has("node") ? (params.get("node") ?? "").trim() : fallback.node,
    graphQuery: params.has("gq") ? (params.get("gq") ?? "") : fallback.graphQuery,
    graphTypes: params.has("gtypes") ? list(params.get("gtypes")) : fallback.graphTypes,
    directoryTab,
    directoryQuery: params.has("dq") ? (params.get("dq") ?? "") : fallback.directoryQuery,
    directorySort: params.has("dsort") ? (params.get("dsort") ?? defaultSort.column) : fallback.directorySort || defaultSort.column,
    directoryDir: params.has("ddir")
      ? oneOf(params.get("ddir"), SORT_DIRECTIONS, fallback.directoryDir)
      : fallback.directoryDir || defaultSort.direction,
    country: params.has("country")
      ? (params.get("country") ?? "").trim().toUpperCase()
      : params.has("market")
        ? (params.get("market") ?? "").trim().toUpperCase()
        : fallback.country,
    groupKind: groupKey ? groupKind : "",
    groupKey,
    lens: params.has("lens")
      ? params.get("lens") === "record" || params.get("lens") === "brief"
        ? "brief"
        : "evidence"
      : fallback.lens,
  };
}

export function sessionToParams(session: SessionState) {
  const params = new URLSearchParams();
  const defaults = defaultSession();
  if (session.view !== DEFAULT_VIEW) params.set("view", session.view);
  if (session.spatial === "globe" || session.spatial === "map") {
    if (session.view === DEFAULT_VIEW) params.set("view", session.spatial);
    else params.set("spatial", session.spatial);
  }
  if (session.filters.query) params.set("q", session.filters.query);
  if (session.filters.markets.length) params.set("location", session.filters.markets.join(","));
  if (session.filters.sectors.length) params.set("industry", session.filters.sectors.join(","));
  if (session.filters.eventTypes.length) params.set("event", session.filters.eventTypes.join(","));
  if (session.filters.controlCategories?.length) {
    params.set("control", session.filters.controlCategories.join(","));
  }
  if (session.filters.confidences.length) params.set("confidence", session.filters.confidences.join(","));
  if (session.filters.from) params.set("from", session.filters.from);
  if (session.filters.to) params.set("to", session.filters.to);
  if (session.filters.asOf) params.set("asOf", session.filters.asOf);
  if (session.filters.playbackDate) params.set("playbackDate", session.filters.playbackDate);
  if (session.incidentId) params.set("incident", session.incidentId);
  if (session.stack !== DEFAULT_STACK) params.set("stack", session.stack);
  if (session.sankey !== DEFAULT_SANKEY) params.set("sankey", session.sankey);
  if (session.breakdown !== DEFAULT_BREAKDOWN) params.set("bd", session.breakdown);
  if (session.unclassified === false) params.set("unclassified", "0");
  if (session.slice) params.set("slice", session.slice);
  if (session.slice && session.sliceTitle) params.set("st", session.sliceTitle);
  if (session.graph !== DEFAULT_GRAPH_SCOPE) params.set("graph", session.graph);
  if (session.node) params.set("node", session.node);
  if (session.graphQuery) params.set("gq", session.graphQuery);
  if (!sameList(session.graphTypes, defaults.graphTypes)) params.set("gtypes", session.graphTypes.join(","));
  if (session.directoryTab !== DEFAULT_DIRECTORY_TAB) params.set("dir", session.directoryTab);
  if (session.directoryQuery) params.set("dq", session.directoryQuery);
  const defaultSort = DEFAULT_DIRECTORY_SORT[session.directoryTab];
  if (session.directorySort && session.directorySort !== defaultSort.column) params.set("dsort", session.directorySort);
  if (session.directoryDir && session.directoryDir !== defaultSort.direction) params.set("ddir", session.directoryDir);
  if (session.country) params.set("country", session.country);
  if (session.groupKind === "company" && session.groupKey) params.set("entity", session.groupKey);
  if (session.groupKind === "adversary" && session.groupKey) params.set("actor", session.groupKey);
  if (session.groupKind === "sector" && session.groupKey) params.set("sector", session.groupKey);
  if (session.groupKind === "event" && session.groupKey) params.set("eventNode", session.groupKey);
  if (session.groupKind === "control" && session.groupKey) params.set("controlNode", session.groupKey);
  if (session.lens === "brief") params.set("lens", "record");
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

function coerceStoredSession(parsed: Partial<SessionState>): SessionState {
  const base = defaultSession();
  const filters = { ...base.filters, ...(parsed.filters ?? {}) };
  delete (filters as FilterState & { severities?: unknown }).severities;
  return {
    ...base,
    ...parsed,
    filters,
    graphTypes: Array.isArray(parsed.graphTypes) ? parsed.graphTypes : base.graphTypes,
    breakdown: parsed.breakdown && BREAKDOWN_MODES.has(parsed.breakdown) ? parsed.breakdown : base.breakdown,
  };
}

function parseStoredSession(raw: string, dropDateWindow: boolean): SessionState {
  const parsed = coerceStoredSession(JSON.parse(raw) as Partial<SessionState>);
  const params = sessionToParams(parsed);
  if (parsed.view) params.set("tab", parsed.view);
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

export function hasUrlState(search = typeof window === "undefined" ? "" : window.location.search) {
  return [...new URLSearchParams(search).keys()].length > 0;
}

export function readSessionFromLocation(search = window.location.search): SessionState {
  return parseSessionParams(new URLSearchParams(search), defaultSession());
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
  return parseSessionParams(params, defaultSession());
}

export type HistoryMode = "push" | "replace";

export function writeSessionUrl(session: SessionState, mode: HistoryMode = "replace") {
  const params = sessionToParams(session);
  const query = params.toString();
  const next = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next === current) return;
  if (mode === "push") window.history.pushState(null, "", next);
  else window.history.replaceState(null, "", next);
}

export function shareableUrl(session: SessionState) {
  const params = sessionToParams(session);
  const query = params.toString();
  return `${window.location.origin}${window.location.pathname}${query ? `?${query}` : ""}`;
}
