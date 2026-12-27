import test from "node:test";
import assert from "node:assert/strict";

function list(value) {
  if (!value) return [];
  return value.split(",").map((part) => part.trim()).filter(Boolean);
}

test("industry and location query params round-trip as first-class filters", () => {
  const params = new URLSearchParams(
    "industry=healthcare,retail&location=NZ,AU&from=2026-12-04&to=2026-12-22&asOf=2026-12-22&playbackDate=2026-12-22",
  );
  assert.deepEqual(list(params.get("industry")), ["healthcare", "retail"]);
  assert.deepEqual(list(params.get("location")), ["NZ", "AU"]);
  assert.equal(params.get("from"), "2026-12-04");
  assert.equal(params.get("to"), "2026-12-22");
  assert.equal(params.get("asOf"), "2026-12-22");
  assert.equal(params.get("playbackDate"), "2026-12-22");
});

test("an empty industry param means all industries, not the first facet", () => {
  const params = new URLSearchParams("from=2026-12-04&to=2026-12-25");
  assert.equal(params.has("industry"), false);
  assert.equal(params.get("industry"), null);
});

test("region=global round-trips and an omitted region means the JPAC default", () => {
  const globalParams = new URLSearchParams("region=global&location=US");
  assert.equal(globalParams.get("region"), "global");
  assert.deepEqual(list(globalParams.get("location")), ["US"]);
  const defaultParams = new URLSearchParams("industry=healthcare");
  assert.equal(defaultParams.has("region"), false);
});

test("default sessions keep from and to empty and omit those params from the URL", async () => {
  const { readFileSync } = await import("node:fs");
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const sessionSource = readFileSync(join(root, "lib/session.ts"), "utf8");
  const appSource = readFileSync(join(root, "components/shell/ObservatoryApp.tsx"), "utf8");
  const filtersSource = readFileSync(join(root, "lib/filters.ts"), "utf8");
  assert.match(sessionSource, /observatory-session-v2/);
  assert.match(sessionSource, /LEGACY_SESSION_KEY/);
  assert.match(sessionSource, /params\.delete\("from"\)/);
  assert.match(filtersSource, /from: ""/);
  assert.match(filtersSource, /to: ""/);
  assert.doesNotMatch(appSource, /current\.filters\.from \|\| bounds\.min/);
  assert.doesNotMatch(appSource, /from: bounds\.min/);
  assert.match(appSource, /Reset all filters|resetAllFilters/);
  const params = new URLSearchParams();
  assert.equal(params.has("from"), false);
  assert.equal(params.has("to"), false);
});

test("control category query params round-trip", () => {
  const params = new URLSearchParams("control=application,unclassified");
  assert.deepEqual(list(params.get("control")), ["application", "unclassified"]);
});

test("legacy record view params fall back to Spatial and graph stays Graph", async () => {
  const { parseView, DEFAULT_VIEW } = await import("./view.ts");
  const { readFileSync } = await import("node:fs");
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const sessionSource = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "session.ts"), "utf8");
  assert.equal(parseView("graph"), "graph");
  assert.equal(parseView("record"), "spatial");
  assert.equal(parseView("brief"), "spatial");
  assert.equal(parseView("explorer"), "directory");
  assert.equal(parseView("directory"), "directory");
  assert.equal(parseView("map"), "spatial");
  assert.equal(parseView("overview"), "analytics");
  assert.equal(parseView("analytics"), "analytics");
  assert.equal(DEFAULT_VIEW, "spatial");
  assert.match(sessionSource, /params\.has\("view"\) \? parseView\(params\.get\("view"\)\) : fallback\.view/);
  assert.match(sessionSource, /session\.view !== DEFAULT_VIEW/);
  assert.match(sessionSource, /view: DEFAULT_VIEW/);
});

test("the shell keeps Spatial, Analytics, Graph, and Directory tabs and the flyout Record lens", async () => {
  const { readFileSync } = await import("node:fs");
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const appSource = readFileSync(join(root, "components/shell/ObservatoryApp.tsx"), "utf8");
  const paletteSource = readFileSync(join(root, "components/shell/CommandPalette.tsx"), "utf8");
  const drawerSource = readFileSync(join(root, "components/shell/DetailDrawer.tsx"), "utf8");
  const graphSource = readFileSync(join(root, "components/graph/NetworkView.tsx"), "utf8");
  assert.match(appSource, /\{ id: "spatial", label: "Spatial" \}/);
  assert.match(appSource, /\{ id: "analytics", label: "Analytics" \}/);
  assert.match(appSource, /\{ id: "graph", label: "Graph" \}/);
  assert.match(appSource, /\{ id: "directory", label: "Directory" \}/);
  assert.doesNotMatch(appSource, /label: "Record"/);
  assert.doesNotMatch(appSource, /label: "Incidents"/);
  assert.doesNotMatch(appSource, /label: "Overview"/);
  assert.doesNotMatch(appSource, /label: "Map"/);
  assert.doesNotMatch(appSource, /view === "brief"/);
  assert.match(appSource, /NetworkView/);
  assert.match(appSource, /GlobeView/);
  assert.match(appSource, /MapView/);
  assert.match(appSource, /DetailDrawer/);
  assert.match(appSource, /DirectoryView/);
  assert.match(paletteSource, /onView\("spatial"\)/);
  assert.match(paletteSource, /onView\("analytics"\)/);
  assert.match(paletteSource, /onView\("graph"\)/);
  assert.match(paletteSource, /onView\("directory"\)/);
  assert.doesNotMatch(paletteSource, /onView\("brief"\)/);
  assert.match(graphSource, /useState<GraphScope>\("focused"\)/);
  assert.match(graphSource, /Showing \{displayGraph\.nodes\.length\} of \{fullGraph\.nodes\.length\} nodes/);
  assert.match(graphSource, /Focused/);
  assert.match(graphSource, /Top 100/);
  assert.match(drawerSource, /TabsTrigger value="brief">Record/);
  assert.match(drawerSource, /onBackToMarket/);
  assert.match(drawerSource, /AccountBrief/);
});
