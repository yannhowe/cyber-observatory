import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("From and Through date window keeps the manual slider and drops Play/Pause", () => {
  const scrubber = read("components/shell/TimeScrubber.tsx");
  const app = read("components/shell/ObservatoryApp.tsx");
  assert.match(scrubber, /aria-label="Date window"/);
  assert.match(scrubber, /aria-label="From date"/);
  assert.match(scrubber, /aria-label="Through date"/);
  assert.match(scrubber, /<Slider/);
  assert.match(scrubber, /value=\{\[fromIndex, toIndex\]\}/);
  assert.doesNotMatch(scrubber, /Play time window|Pause time playback|onTogglePlay/);
  assert.doesNotMatch(app, /setPlaying|onTogglePlay|setInterval/);
  assert.match(app, /from=\{filters\.from\}/);
  assert.match(app, /to=\{filters\.to\}/);
  assert.match(app, /persistWindowBound\(clamped\.from, bounds\.min\)/);
  assert.match(app, /stage-body" key=\{`\$\{view\}-\$\{filters\.region\}-\$\{filters\.sectors\.join\(\)\}-\$\{filters\.markets\.join\(\)\}`\}/);
});

test("globe and map keep their instances and refresh filtered GeoJSON in place", () => {
  const globe = read("components/spatial/GlobeCanvas.tsx");
  const map = read("components/spatial/MapCanvas.tsx");
  const globeView = read("components/spatial/GlobeView.tsx");
  const mapView = read("components/spatial/MapView.tsx");
  assert.match(globe, /function syncGlobeData/);
  assert.match(globe, /polygonsData\(globePolygonCollection/);
  assert.match(globe, /pointsData\(points\)/);
  assert.match(globe, /arcsData\(\[\]\)/);
  assert.doesNotMatch(globe, /globeArcs|onArcClick|arcDashAnimateTime/);
  assert.doesNotMatch(globe, /playing/);
  assert.doesNotMatch(globeView, /hotspot or arc/);
  assert.doesNotMatch(mapView, /hotspot or arc/);
  assert.match(map, /function syncMapSources/);
  assert.match(map, /\.setData\(enrichMarketCollection/);
  assert.match(map, /\.setData\(incidentPointCollection/);
  assert.match(map, /\.setData\(hotspotCollection/);
  const syncMapData = map.slice(map.indexOf("const syncMapData"), map.indexOf("if (!map.isStyleLoaded()"));
  assert.match(syncMapData, /syncMapSources/);
  assert.doesNotMatch(syncMapData, /fitBounds|resize\(/);
  assert.doesNotMatch(globeView, /midPlayback|spatial\.clock\.timeMs, playing/);
  assert.doesNotMatch(mapView, /midPlayback|spatial\.clock\.timeMs, playing/);
  assert.match(globeView, /\[chrome\.bumpFocus, filters\.region\]/);
  assert.match(mapView, /\[chrome\.bumpFocus, filters\.region\]/);
});
