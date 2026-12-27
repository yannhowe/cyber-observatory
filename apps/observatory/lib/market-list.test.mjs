import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const incidents = JSON.parse(readFileSync(join(root, "../public/data/incidents.json"), "utf8"));
const markets = JSON.parse(readFileSync(join(root, "../public/data/markets.json"), "utf8"));
const jpac = JSON.parse(readFileSync(join(root, "jpac-markets.json"), "utf8"));

test("Singapore has a multi-incident filtered set, not a single first row", () => {
  const singapore = markets.find((market) => market.code === "SG");
  assert.equal(singapore?.name, "Singapore");
  const sg = incidents.filter(
    (incident) => incident.markets.includes("SG") && incident.markets.some((code) => jpac.includes(code)),
  );
  assert.ok(sg.length > 1);
  assert.equal(sg.length, singapore.incidentCount);
});

test("market selection opens a list instead of the first filtered incident", () => {
  const app = readFileSync(join(root, "../components/shell/ObservatoryApp.tsx"), "utf8");
  const drawer = readFileSync(join(root, "../components/shell/DetailDrawer.tsx"), "utf8");
  const map = readFileSync(join(root, "../components/spatial/MapView.tsx"), "utf8");
  const globe = readFileSync(join(root, "../components/spatial/GlobeView.tsx"), "utf8");
  const analytics = readFileSync(join(root, "../components/charts/AnalyticsView.tsx"), "utf8");
  const ticker = readFileSync(join(root, "../components/shell/ActivityTicker.tsx"), "utf8");
  assert.match(app, /selectMarket\(selection\.id\)/);
  assert.match(ticker, /TICKER_INTERVAL_MS = 1000/);
  assert.match(ticker, /TICKER_SLIDE_MS = 250/);
  assert.match(app, /incidentLookupToken/);
  assert.match(app, /findIncident/);
  assert.match(app, /controlCategories/);
  assert.match(app, /playing: false/);
  assert.match(app, /MotionProvider/);
  assert.match(app, /RollingNumber/);
  assert.match(app, /uniqueVictimOrganisations/);
  assert.match(app, /reportedAffectedIndividuals/);
  assert.doesNotMatch(app, /setPlaying|onTogglePlay|setInterval/);
  assert.match(analytics, /sankey/);
  assert.match(analytics, /SlidingPills/);
  assert.doesNotMatch(app, /applyFilters\(data\.incidents, \{ \.\.\.filters, markets: \[selection\.id\] \}\)\[0\]/);
  assert.match(drawer, /marketListTitle/);
  assert.match(drawer, /marketBackLabel/);
  assert.match(drawer, /onBackToMarket/);
  assert.match(drawer, /market-incident-badges flex w-full min-w-0 max-w-full flex-wrap/);
  assert.match(drawer, /market-incident-row box-border w-full min-w-0 max-w-full/);
  assert.match(drawer, /break-words/);
  const css = readFileSync(join(root, "../app/globals.css"), "utf8");
  assert.match(css, /\[data-slot="sheet-content"\] \[data-slot="scroll-area-viewport"\] > div/);
  assert.match(css, /display:\s*block\s*!important/);
  assert.match(css, /\.market-incident-badges[\s\S]*flex-wrap:\s*wrap/);
  assert.match(css, /\.market-incident-row[\s\S]*max-width:\s*100%/);
  assert.match(map, /onSelect\(\{ kind: "market", id: code \}\)/);
  assert.match(globe, /onSelect\(\{ kind: "market", id: code \}\)/);
  assert.match(map, /CountLegend/);
  assert.match(globe, /CountLegend/);
  const toolbar = readFileSync(join(root, "../components/spatial/SpatialChrome.tsx"), "utf8");
  const chrome = readFileSync(join(root, "../components/spatial/useSpatialChrome.ts"), "utf8");
  const globeCanvas = readFileSync(join(root, "../components/spatial/GlobeCanvas.tsx"), "utf8");
  assert.doesNotMatch(toolbar, /activity|severity|sector|showOverlay|onOverlay/);
  assert.doesNotMatch(chrome, /overlay|SpatialOverlay/);
  assert.doesNotMatch(globe, /overlay|onOverlay|showOverlay/);
  assert.doesNotMatch(globeCanvas, /overlay|severityColor|sectorColor|activityColor/);
  assert.match(globeCanvas, /countStepColor/);
  assert.doesNotMatch(map, /latestIncident\(incidents, code\)/);
  assert.doesNotMatch(globe, /latestIncident\(incidents, code\)/);
});
