import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const observatoryRoot = pathToFileURL(`${join(dirname(fileURLToPath(import.meta.url)), "..")}/`).href;

register(
  `data:text/javascript,${encodeURIComponent(`
    const observatoryRoot = ${JSON.stringify(observatoryRoot)};
    export async function resolve(specifier, context, nextResolve) {
      if (specifier.startsWith("@/")) {
        const mapped = new URL(specifier.slice(2), observatoryRoot);
        try {
          return await nextResolve(mapped.href, context);
        } catch {
          return nextResolve(mapped.href + ".ts", context);
        }
      }
      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        !/\\.(ts|tsx|mjs|js|json)$/.test(specifier)
      ) {
        try {
          return await nextResolve(specifier + ".ts", context);
        } catch {
          return nextResolve(specifier, context);
        }
      }
      return nextResolve(specifier, context);
    }
    export async function load(url, context, nextLoad) {
      if (url.endsWith(".json")) {
        return nextLoad(url, { ...context, importAttributes: { type: "json" } });
      }
      return nextLoad(url, context);
    }
  `)}`,
  pathToFileURL("./"),
);

const {
  defaultSession,
  homeSession,
  parseSessionParams,
  sessionToParams,
} = await import("./session.ts");
const { findIncident } = await import("./codes.ts");
const { applyFilters, EMPTY_FILTERS } = await import("./filters.ts");
const { incidentInScope } = await import("./region.ts");
const { applyGraphExplore, applyGraphFocus, graphExploreSession, graphFocusSession } = await import("./graph-url.ts");
const { parseView, DEFAULT_VIEW } = await import("./view.ts");
const { resolveSliceMembers } = await import("./slice.ts");

const root = dirname(fileURLToPath(import.meta.url));
const incidents = JSON.parse(readFileSync(join(root, "../public/data/incidents.json"), "utf8"));

function roundTrip(session) {
  return parseSessionParams(sessionToParams(session), defaultSession());
}

test("industry and location query params round-trip as first-class filters", () => {
  const session = parseSessionParams(
    new URLSearchParams(
      "industry=healthcare,retail&location=NZ,AU&from=2026-12-04&to=2026-12-22&asOf=2026-12-22&playbackDate=2026-12-22",
    ),
  );
  assert.deepEqual(session.filters.sectors, ["healthcare", "retail"]);
  assert.deepEqual(session.filters.markets, ["NZ", "AU"]);
  const params = sessionToParams(session);
  assert.equal(params.get("industry"), "healthcare,retail");
  assert.equal(params.get("location"), "NZ,AU");
  assert.equal(params.get("from"), "2026-12-04");
  assert.equal(params.get("to"), "2026-12-22");
});

test("an empty industry param means all industries, not the first facet", () => {
  const session = parseSessionParams(new URLSearchParams("from=2026-12-04&to=2026-12-25"));
  assert.deepEqual(session.filters.sectors, []);
  assert.equal(sessionToParams(session).has("industry"), false);
});

test("legacy region=global is ignored and non-JPAC locations drop out of the session", () => {
  const legacy = parseSessionParams(new URLSearchParams("region=global&location=US,SG"));
  assert.equal(legacy.filters.region, "jpac");
  assert.deepEqual(legacy.filters.markets, ["SG"]);
  assert.equal(sessionToParams(legacy).has("region"), false);
  const omitted = parseSessionParams(new URLSearchParams("industry=healthcare"));
  assert.equal(omitted.filters.region, "jpac");
  assert.equal(sessionToParams(omitted).has("region"), false);
});

test("default sessions keep from and to empty and omit those params from the URL", async () => {
  const sessionSource = readFileSync(join(root, "session.ts"), "utf8");
  const appSource = readFileSync(join(root, "../components/shell/ObservatoryApp.tsx"), "utf8");
  const filtersSource = readFileSync(join(root, "filters.ts"), "utf8");
  assert.match(sessionSource, /observatory-session-v2/);
  assert.match(sessionSource, /LEGACY_SESSION_KEY/);
  assert.match(sessionSource, /params\.delete\("from"\)/);
  assert.match(filtersSource, /from: ""/);
  assert.match(filtersSource, /to: ""/);
  assert.doesNotMatch(appSource, /current\.filters\.from \|\| bounds\.min/);
  assert.doesNotMatch(appSource, /from: bounds\.min/);
  assert.match(appSource, /Reset all filters|resetAllFilters/);
  const params = sessionToParams(defaultSession());
  assert.equal(params.has("from"), false);
  assert.equal(params.has("to"), false);
  assert.equal(params.toString(), "");
});

test("legacy severity query params are ignored and other filters still apply", () => {
  const session = parseSessionParams(
    new URLSearchParams("severity=critical,unspecified&location=SG&event=Mixed&control=cloud-cspm"),
    defaultSession(),
  );
  assert.equal("severities" in session.filters, false);
  assert.deepEqual(session.filters.markets, ["SG"]);
  assert.deepEqual(session.filters.eventTypes, ["Mixed"]);
  assert.deepEqual(session.filters.controlCategories, ["cloud-cspm"]);
  const params = sessionToParams(session);
  assert.equal(params.has("severity"), false);
  assert.equal(params.get("location"), "SG");
  assert.equal(params.get("event"), "Mixed");
  assert.equal(params.get("control"), "cloud-cspm");
  const unfiltered = applyFilters(incidents, { ...EMPTY_FILTERS, region: "global" });
  const withLegacySeverity = applyFilters(incidents, {
    ...EMPTY_FILTERS,
    ...parseSessionParams(new URLSearchParams("severity=critical"), defaultSession()).filters,
    region: "global",
  });
  assert.equal(withLegacySeverity.length, unfiltered.length);
  const confidence = parseSessionParams(new URLSearchParams("confidence=high"), defaultSession());
  assert.deepEqual(confidence.filters.confidences, ["high"]);
  assert.equal(sessionToParams(confidence).get("confidence"), "high");
});

test("More filters keep control category and event type without a Severity facet", () => {
  const rail = readFileSync(join(root, "../components/shell/FilterRail.tsx"), "utf8");
  const globalFilters = readFileSync(join(root, "../components/shell/GlobalFilters.tsx"), "utf8");
  const app = readFileSync(join(root, "../components/shell/ObservatoryApp.tsx"), "utf8");
  const sessionSource = readFileSync(join(root, "session.ts"), "utf8");
  const filtersSource = readFileSync(join(root, "filters.ts"), "utf8");
  assert.match(rail, /title="Control category"/);
  assert.match(rail, /title="Event type"/);
  assert.match(globalFilters, /Search incidents/);
  assert.doesNotMatch(rail, /Search incidents/);
  assert.doesNotMatch(rail, /Severity|severities/);
  assert.doesNotMatch(app, /severities/);
  assert.doesNotMatch(sessionSource, /params\.(has|get|set)\("severity"\)/);
  assert.doesNotMatch(filtersSource, /severities/);
});

test("control category query params round-trip", () => {
  const session = parseSessionParams(new URLSearchParams("control=application,unclassified"));
  assert.deepEqual(session.filters.controlCategories, ["application", "unclassified"]);
  assert.equal(sessionToParams(session).get("control"), "application,unclassified");
});

test("control=cloud-cspm restores the widened Cloud / CSPM counts from the regenerated export", () => {
  const session = parseSessionParams(new URLSearchParams("control=cloud-cspm"), defaultSession());
  assert.deepEqual(session.filters.controlCategories, ["cloud-cspm"]);
  assert.equal(sessionToParams(session).get("control"), "cloud-cspm");
  const jpacMatches = applyFilters(incidents, {
    ...EMPTY_FILTERS,
    ...session.filters,
    region: "jpac",
  });
  assert.equal(incidents.filter((incident) => (incident.controlCategories || []).includes("cloud-cspm")).length, 30);
  assert.equal(jpacMatches.length, 30);
  assert.ok(jpacMatches.every((incident) => incidentInScope(incident, { ...EMPTY_FILTERS, region: "jpac" })));
  assert.ok(jpacMatches.some((incident) => incident.incidentCode === "INC-2024-0029"));
});

test("legacy Spatial and Analytics params open Overview and graph stays Graph", async () => {
  const sessionSource = readFileSync(join(root, "session.ts"), "utf8");
  assert.equal(parseView("graph"), "graph");
  assert.equal(parseView("record"), "overview");
  assert.equal(parseView("brief"), "overview");
  assert.equal(parseView("explorer"), "directory");
  assert.equal(parseView("directory"), "directory");
  assert.equal(parseView("map"), "overview");
  assert.equal(parseView("overview"), "overview");
  assert.equal(parseView("spatial"), "overview");
  assert.equal(parseView("analytics"), "overview");
  assert.equal(DEFAULT_VIEW, "overview");
  assert.equal(parseSessionParams(new URLSearchParams("view=graph")).view, "graph");
  assert.equal(parseSessionParams(new URLSearchParams("view=directory")).view, "directory");
  assert.equal(parseSessionParams(new URLSearchParams("view=overview")).view, "overview");
  assert.equal(parseSessionParams(new URLSearchParams("view=spatial")).view, "overview");
  assert.equal(parseSessionParams(new URLSearchParams("view=analytics")).view, "overview");
  assert.equal(parseSessionParams(new URLSearchParams("view=record")).view, "overview");
  assert.equal(parseSessionParams(new URLSearchParams("tab=analytics")).view, "overview");
  assert.equal(parseSessionParams(new URLSearchParams("tab=spatial")).view, "overview");
  assert.equal(parseSessionParams(new URLSearchParams("tab=graph")).view, "graph");
  assert.equal(parseSessionParams(new URLSearchParams("view=globe")).view, "overview");
  assert.equal(parseSessionParams(new URLSearchParams("view=map")).view, "overview");
  assert.equal(parseSessionParams(new URLSearchParams("spatial=globe")).view, "overview");
  assert.equal("spatial" in parseSessionParams(new URLSearchParams("view=globe")), false);
  assert.equal("spatial" in parseSessionParams(new URLSearchParams("spatial=map&view=graph")), false);
  assert.equal(parseSessionParams(new URLSearchParams("spatial=globe&view=graph")).view, "graph");
  assert.equal(sessionToParams(parseSessionParams(new URLSearchParams("view=globe"))).has("view"), false);
  assert.equal(sessionToParams(parseSessionParams(new URLSearchParams("view=map"))).has("view"), false);
  assert.equal(sessionToParams(parseSessionParams(new URLSearchParams("spatial=globe"))).has("spatial"), false);
  assert.match(sessionSource, /session\.view !== DEFAULT_VIEW/);
  assert.match(sessionSource, /params\.set\("view", session\.view\)/);
  assert.doesNotMatch(sessionSource, /params\.set\("spatial"/);
  assert.doesNotMatch(sessionSource, /view === "globe"/);
});

test("the shell keeps Overview, Graph, and Directory tabs and the flyout Record lens", async () => {
  const appSource = readFileSync(join(root, "../components/shell/ObservatoryApp.tsx"), "utf8");
  const paletteSource = readFileSync(join(root, "../components/shell/CommandPalette.tsx"), "utf8");
  const drawerSource = readFileSync(join(root, "../components/shell/DetailDrawer.tsx"), "utf8");
  const graphSource = readFileSync(join(root, "../components/graph/NetworkView.tsx"), "utf8");
  const cssSource = readFileSync(join(root, "../app/globals.css"), "utf8");
  assert.match(appSource, /id: "overview", label: "Overview"/);
  assert.match(appSource, /id: "graph", label: "Graph"/);
  assert.match(appSource, /id: "directory", label: "Directory"/);
  assert.doesNotMatch(appSource, /label: "Spatial"/);
  assert.doesNotMatch(appSource, /label: "Analytics"/);
  assert.doesNotMatch(appSource, /label: "Record"/);
  assert.match(appSource, /view === "overview"/);
  assert.match(appSource, /id="overview-analytics"/);
  assert.doesNotMatch(appSource, /GlobeView|GlobeCanvas|globe\.gl|3D Globe/);
  assert.match(appSource, /MapView/);
  const toolbar = readFileSync(join(root, "../components/spatial/SpatialChrome.tsx"), "utf8");
  assert.doesNotMatch(toolbar, /Globe and map|onSurface|"globe"|"map"/);
  assert.match(appSource, /AnalyticsView/);
  assert.match(appSource, /view-tabs-list/);
  assert.match(appSource, /view-tabs-trigger/);
  assert.match(appSource, /NetworkView/);
  assert.match(appSource, /DetailDrawer/);
  assert.match(appSource, /DirectoryView/);
  assert.match(appSource, /popstate/);
  assert.match(appSource, /history\.pushState|writeSessionUrl\(session, historyMode/);
  assert.match(paletteSource, /onView\("overview"\)/);
  assert.match(paletteSource, /onView\("directory"\)/);
  assert.match(cssSource, /\.view-tabs-list/);
  assert.match(cssSource, /cursor: pointer/);
  assert.match(graphSource, /useState<GraphScope>\("focused"\)/);
  assert.match(graphSource, /Showing \{displayGraph\.nodes\.length\} of \{fullGraph\.nodes\.length\} nodes/);
  assert.match(graphSource, /Focused shows/);
  assert.match(graphSource, /"focused", "top100", "all"/);
  assert.match(graphSource, /Click again for details/);
  assert.match(graphSource, /onNodeFocus/);
  assert.match(graphSource, /highlightIds/);
  assert.match(appSource, /applyGraphFocus/);
  assert.match(appSource, /onNodeFocus=\{focusGraphNode\}/);
  assert.match(drawerSource, /TabsTrigger value="brief"/);
  assert.match(drawerSource, />\s*Record\s*</);
  assert.match(drawerSource, /onBackToMarket/);
});

test("serialize omits defaults and deserialize restores a full shareable view", () => {
  const session = {
    ...defaultSession(),
    view: "overview",
    stack: "industry",
    sankey: "country-industry-control",
    breakdown: "control-categories",
    unclassified: false,
    slice: "sankey:L:JP",
    graph: "top100",
    node: "market:JP",
    directoryTab: "companies",
    directoryQuery: "bandai",
    directorySort: "incidentCount",
    directoryDir: "desc",
    country: "JP",
    incidentId: "INC-2025-0222",
    filters: {
      ...defaultSession().filters,
      query: "filmworks",
      region: "jpac",
      sectors: ["Information"],
      industry: ["Information"],
      markets: ["JP"],
      location: ["JP"],
      eventTypes: ["Mixed"],
      controlCategories: ["application"],
      from: "2025-01-01",
      to: "2026-07-06",
      asOf: "2026-07-06",
      playbackDate: "2026-07-06",
    },
  };
  const params = sessionToParams(session);
  assert.equal(params.has("tab"), false);
  assert.equal(params.has("view"), false);
  assert.equal(params.has("spatial"), false);
  assert.equal(params.has("stack"), true);
  const restored = parseSessionParams(params, defaultSession());
  assert.equal(restored.view, "overview");
  assert.equal("spatial" in restored, false);
  assert.equal(restored.stack, "industry");
  assert.equal(restored.sankey, "country-industry-control");
  assert.equal(restored.breakdown, "control-categories");
  assert.equal(params.get("bd"), "control-categories");
  assert.equal(restored.unclassified, false);
  assert.equal(restored.slice, "sankey:L:JP");
  assert.equal(restored.graph, "top100");
  assert.equal(restored.directoryTab, "companies");
  assert.equal(restored.directoryQuery, "bandai");
  assert.equal(restored.country, "JP");
  assert.equal(restored.incidentId, "INC-2025-0222");
  assert.equal(restored.filters.query, "filmworks");
  assert.deepEqual(roundTrip(session).filters.markets, ["JP"]);
});

test("invalid params are ignored and defaults stay omitted", () => {
  const session = parseSessionParams(
    new URLSearchParams("tab=nope&stack=pie&sankey=other&bd=heatmap&graph=huge&from=not-a-date&unclassified=maybe"),
  );
  assert.equal(session.view, "overview");
  assert.equal(session.stack, "country");
  assert.equal(session.sankey, "country-industry-event");
  assert.equal(session.breakdown, "countries");
  assert.equal(session.graph, "focused");
  assert.equal(session.filters.from, "");
  assert.equal(sessionToParams(session).toString(), "");
});

test("INC-YYYY-NNNN resolves from a shareable incident param", () => {
  const session = parseSessionParams(new URLSearchParams("incident=INC-2025-0222"));
  assert.equal(session.incidentId, "INC-2025-0222");
  const found = findIncident(incidents, session.incidentId);
  assert.equal(found?.name, "Bandai Namco Filmworks");
  assert.equal(found?.incidentCode, "INC-2025-0222");
  const bySlug = findIncident(incidents, "umd-bandai-namco-filmworks-2026-07-06-9bd3e6a1");
  assert.equal(bySlug?.incidentCode, "INC-2025-0222");
});

test("Breakdowns tab URLs omit Countries and restore the other tabs", () => {
  const defaults = sessionToParams(defaultSession());
  assert.equal(defaults.has("bd"), false);
  const industries = parseSessionParams(new URLSearchParams("tab=analytics&bd=industries"), defaultSession());
  assert.equal(industries.view, "overview");
  assert.equal(industries.breakdown, "industries");
  assert.equal(sessionToParams(industries).get("bd"), "industries");
  const attackTypes = parseSessionParams(new URLSearchParams("tab=analytics&bd=attack-types"));
  assert.equal(attackTypes.breakdown, "attack-types");
  const control = parseSessionParams(new URLSearchParams("tab=analytics&bd=control-categories"));
  assert.equal(control.breakdown, "control-categories");
  const actors = parseSessionParams(new URLSearchParams("tab=analytics&bd=actors"));
  assert.equal(actors.breakdown, "actors");
  const countries = parseSessionParams(new URLSearchParams("tab=analytics&bd=countries"));
  assert.equal(countries.breakdown, "countries");
  assert.equal(sessionToParams(countries).has("bd"), false);
});

test("Analytics slice URLs restore the slice token and title for the list drawer", () => {
  const session = parseSessionParams(
    new URLSearchParams("tab=analytics&slice=sankey:L:SG&st=Singapore"),
    defaultSession(),
  );
  assert.equal(session.view, "overview");
  assert.equal(session.slice, "sankey:L:SG");
  assert.equal(session.sliceTitle, "Singapore");
  assert.equal(session.incidentId, "");
  const params = sessionToParams(session);
  assert.equal(params.get("slice"), "sankey:L:SG");
  assert.equal(params.get("st"), "Singapore");
  const withIncident = parseSessionParams(
    new URLSearchParams("tab=analytics&slice=sankey:L:SG&st=Singapore&incident=INC-2026-0511"),
    defaultSession(),
  );
  assert.equal(withIncident.slice, "sankey:L:SG");
  assert.equal(withIncident.incidentId, "INC-2026-0511");
});

test("Graph first click focuses a node without opening the details drawer", () => {
  const japan = {
    id: "market:JP",
    type: "market",
    label: "Japan",
    meta: { code: "JP" },
  };
  const focused = graphFocusSession(japan);
  const params = sessionToParams(focused);
  assert.equal(params.get("view"), "graph");
  assert.equal(params.get("node"), "market:JP");
  assert.equal(params.has("country"), false);
  assert.equal(params.has("incident"), false);
  assert.equal(params.has("entity"), false);
  const restored = parseSessionParams(params, defaultSession());
  assert.equal(restored.view, "graph");
  assert.equal(restored.node, "market:JP");
  assert.equal(restored.country, "");
  assert.equal(restored.incidentId, "");
  assert.equal(restored.groupKind, "");

  const switched = applyGraphFocus(
    applyGraphExplore(focused, japan, incidents),
    {
      id: "organisation:umd-bandai-namco-filmworks-jp-d509f018",
      type: "organisation",
      label: "Bandai Namco Filmworks",
      meta: { sector: "Information" },
    },
  );
  assert.equal(switched.node, "organisation:umd-bandai-namco-filmworks-jp-d509f018");
  assert.equal(switched.country, "");
  assert.equal(switched.groupKind, "");
  assert.equal(switched.incidentId, "");
});

test("Graph deep-link round-trip: Japan country node, Bandai entity, then incident", () => {
  const japan = {
    id: "market:JP",
    type: "market",
    label: "Japan",
    meta: { code: "JP" },
  };
  const bandai = {
    id: "organisation:umd-bandai-namco-filmworks-jp-d509f018",
    type: "organisation",
    label: "Bandai Namco Filmworks",
    meta: { sector: "Information" },
  };
  const incidentNode = {
    id: "incident:umd-bandai-namco-filmworks-2026-07-06-9bd3e6a1",
    type: "incident",
    label: "Bandai Namco Filmworks",
    meta: { incidentCode: "INC-2025-0222" },
  };

  const japanSession = graphExploreSession(japan, incidents);
  const japanParams = sessionToParams(japanSession);
  assert.equal(japanParams.get("view"), "graph");
  assert.equal(japanParams.get("node"), "market:JP");
  assert.equal(japanParams.get("country"), "JP");
  assert.equal(japanParams.has("graph"), false);
  const japanRestored = parseSessionParams(japanParams, defaultSession());
  assert.equal(japanRestored.view, "graph");
  assert.equal(japanRestored.node, "market:JP");
  assert.equal(japanRestored.country, "JP");
  assert.equal(japanRestored.incidentId, "");

  const bandaiSession = applyGraphExplore(japanSession, bandai, incidents);
  const bandaiParams = sessionToParams(bandaiSession);
  assert.equal(bandaiParams.get("view"), "graph");
  assert.equal(bandaiParams.get("node"), "organisation:umd-bandai-namco-filmworks-jp-d509f018");
  assert.equal(bandaiParams.get("entity"), "id:umd-bandai-namco-filmworks-jp-d509f018");
  assert.equal(bandaiParams.has("country"), false);
  const bandaiRestored = parseSessionParams(bandaiParams, defaultSession());
  assert.equal(bandaiRestored.view, "graph");
  assert.equal(bandaiRestored.node, bandai.id);
  assert.equal(bandaiRestored.groupKind, "company");
  assert.equal(bandaiRestored.groupKey, "id:umd-bandai-namco-filmworks-jp-d509f018");

  const incidentSession = applyGraphExplore(bandaiSession, incidentNode, incidents);
  const incidentParams = sessionToParams(incidentSession);
  assert.equal(incidentParams.get("view"), "graph");
  assert.equal(incidentParams.get("node"), incidentNode.id);
  assert.equal(incidentParams.get("incident"), "INC-2025-0222");
  const incidentRestored = parseSessionParams(incidentParams, defaultSession());
  assert.equal(incidentRestored.view, "graph");
  assert.equal(incidentRestored.node, incidentNode.id);
  assert.equal(incidentRestored.incidentId, "INC-2025-0222");
  assert.equal(findIncident(incidents, incidentRestored.incidentId)?.name, "Bandai Namco Filmworks");

  const history = [japanParams.toString(), bandaiParams.toString(), incidentParams.toString()];
  assert.equal(parseSessionParams(new URLSearchParams(history[2])).incidentId, "INC-2025-0222");
  assert.equal(parseSessionParams(new URLSearchParams(history[1])).groupKey, "id:umd-bandai-namco-filmworks-jp-d509f018");
  assert.equal(parseSessionParams(new URLSearchParams(history[0])).country, "JP");
});

test("header brand home reset clears filters, drawers, drill-down, and URL params", () => {
  const busy = parseSessionParams(
    new URLSearchParams(
      "tab=graph&region=global&q=filmworks&location=JP&industry=Information&event=Mixed&severity=high&confidence=high&control=cloud-cspm&from=2025-01-01&to=2026-07-06&asOf=2026-07-06&playbackDate=2026-07-06&country=JP&entity=id:umd-bandai-namco-filmworks-jp-d509f018&incident=INC-2025-0222&bd=actors&slice=sankey:L:SG&st=Singapore&view=map&graph=top100&node=market:JP",
    ),
    defaultSession(),
  );
  assert.equal(busy.view, "graph");
  assert.equal(busy.filters.region, "jpac");
  assert.equal(busy.filters.query, "filmworks");
  assert.deepEqual(busy.filters.markets, ["JP"]);
  assert.deepEqual(busy.filters.sectors, ["Information"]);
  assert.deepEqual(busy.filters.eventTypes, ["Mixed"]);
  assert.equal("severities" in busy.filters, false);
  assert.deepEqual(busy.filters.confidences, ["high"]);
  assert.deepEqual(busy.filters.controlCategories, ["cloud-cspm"]);
  assert.equal(busy.filters.from, "2025-01-01");
  assert.equal(busy.filters.to, "2026-07-06");
  assert.equal(busy.incidentId, "INC-2025-0222");
  assert.equal(busy.country, "JP");
  assert.equal(busy.groupKind, "company");
  assert.equal(busy.groupKey, "id:umd-bandai-namco-filmworks-jp-d509f018");
  assert.equal(busy.breakdown, "actors");
  assert.equal(busy.slice, "sankey:L:SG");
  assert.equal(busy.sliceTitle, "Singapore");
  assert.equal(busy.node, "market:JP");

  const home = homeSession();
  assert.deepEqual(home, defaultSession());
  assert.equal(home.view, "overview");
  assert.equal("spatial" in home, false);
  assert.equal(home.filters.region, "jpac");
  assert.equal(home.filters.query, "");
  assert.deepEqual(home.filters.markets, []);
  assert.deepEqual(home.filters.sectors, []);
  assert.deepEqual(home.filters.eventTypes, []);
  assert.deepEqual(home.filters.controlCategories, []);
  assert.equal("severities" in home.filters, false);
  assert.deepEqual(home.filters.confidences, []);
  assert.equal(home.filters.from, "");
  assert.equal(home.filters.to, "");
  assert.equal(home.filters.asOf, "");
  assert.equal(home.filters.playbackDate, "");
  assert.equal(home.incidentId, "");
  assert.equal(home.country, "");
  assert.equal(home.groupKind, "");
  assert.equal(home.groupKey, "");
  assert.equal(home.slice, "");
  assert.equal(home.sliceTitle, "");
  assert.equal(home.breakdown, "countries");
  assert.equal(home.node, "");
  assert.equal(home.graph, "focused");
  assert.equal(sessionToParams(home).toString(), "");
  assert.deepEqual(parseSessionParams(new URLSearchParams(), defaultSession()), home);

  const appSource = readFileSync(join(root, "../components/shell/ObservatoryApp.tsx"), "utf8");
  const cssSource = readFileSync(join(root, "../app/globals.css"), "utf8");
  assert.match(appSource, /className="brand"/);
  assert.match(appSource, /aria-label="Return home and clear filters"/);
  assert.match(appSource, /onClick=\{resetToHome\}/);
  assert.match(appSource, /function resetToHome\(\)/);
  assert.match(appSource, /commitSession\(homeSession\(\), "push"\)/);
  assert.match(appSource, /<h1 className="reveal-heading">JAPAC Open Directory of Cyber Incidents<\/h1>/);
  assert.match(appSource, /Cited from public reports/);
  assert.match(appSource, /commitSession\(homeSession\(\), "push"\)/);
  assert.match(cssSource, /\.brand \{[\s\S]*cursor: pointer/);
  assert.match(cssSource, /\.brand:focus-visible/);
  assert.match(cssSource, /\.masthead \{[\s\S]*z-index: 60/);
  assert.match(cssSource, /\.masthead \{[\s\S]*pointer-events: auto/);
  assert.match(cssSource, /\[data-slot="sheet-overlay"\] \{[\s\S]*--masthead-height/);
  assert.match(appSource, /--masthead-height/);
  assert.match(appSource, /ref=\{mastheadRef\}/);
});

test("Breakdowns bar slice tokens restore control-category members", () => {
  const appSource = readFileSync(join(root, "../components/shell/ObservatoryApp.tsx"), "utf8");
  assert.match(appSource, /breakdownMode=\{session\.breakdown\}/);
  assert.match(appSource, /onBreakdownMode=\{\(breakdown\) => patchSession\(\{ breakdown \}, "push"\)\}/);
  const members = resolveSliceMembers("bar:control-categories:cloud-cspm", incidents, EMPTY_FILTERS, {
    stack: "country",
    sankey: "country-industry-event",
    unclassified: true,
  });
  assert.ok(members && members.length > 0);
  assert.ok(
    members.every((id) => {
      const incident = incidents.find((row) => row.id === id);
      return (incident?.controlCategories || []).includes("cloud-cspm");
    }),
  );
});
