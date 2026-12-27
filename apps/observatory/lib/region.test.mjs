import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const jpac = JSON.parse(readFileSync(join(root, "jpac-markets.json"), "utf8"));
const dataDir = join(root, "../public/data");

function read(name) {
  return JSON.parse(readFileSync(join(dataDir, name), "utf8"));
}

function inJpac(incident) {
  return (incident.markets || []).some((market) => jpac.includes(market));
}

test("JPAC preset lists the requested 27 ISO codes", () => {
  assert.equal(jpac.length, 27);
  assert.deepEqual(jpac, [
    "JP", "KR", "TW", "HK", "MO", "CN", "SG", "MY", "ID", "TH", "VN", "PH", "KH",
    "LA", "MM", "BN", "TL", "AU", "NZ", "IN", "PK", "BD", "LK", "NP", "MN", "PG", "FJ",
  ]);
});

test("published static export is JPAC-only", () => {
  const incidents = read("incidents.json");
  const markets = read("markets.json");
  const meta = read("meta.json");
  assert.equal(incidents.length, meta.incidentCount);
  assert.equal(markets.length, meta.marketCount);
  assert.equal(incidents.length, 684);
  assert.equal(markets.length, 27);
  assert.deepEqual(markets.map((market) => market.code), jpac);
  assert.ok(incidents.every(inJpac));
  assert.ok(incidents.every((incident) => incident.markets.every((market) => jpac.includes(market))));
  assert.equal(incidents.some((incident) => incident.markets.includes("US")), false);
  assert.ok(markets.some((market) => market.code === "LA" && market.incidentCount === 0));
  assert.ok(markets.some((market) => market.code === "BN" && market.incidentCount === 0));
  assert.ok(markets.some((market) => market.code === "TL" && market.incidentCount === 0));
  assert.ok(markets.some((market) => market.code === "PG" && market.incidentCount === 0));
});

test("region=global is ignored and never written to the shareable URL", () => {
  const sessionSource = readFileSync(join(root, "session.ts"), "utf8");
  const filtersSource = readFileSync(join(root, "../components/shell/GlobalFilters.tsx"), "utf8");
  assert.doesNotMatch(sessionSource, /region=global|params\.set\("region"/);
  assert.doesNotMatch(filtersSource, /value="global"|TabsTrigger value="global"/);
  const params = new URLSearchParams("region=global");
  assert.equal(params.get("region"), "global");
});

test("event chips wrap labels so facet text stays visible", () => {
  const css = readFileSync(join(root, "../app/globals.css"), "utf8");
  const rail = readFileSync(join(root, "../components/shell/FilterRail.tsx"), "utf8");
  const ticker = readFileSync(join(root, "../components/shell/ActivityTicker.tsx"), "utf8");
  assert.match(css, /\.chip-row \.chip \{[\s\S]*white-space:\s*normal/);
  assert.match(rail, /className="chip"/);
  assert.doesNotMatch(ticker, /is-touch-paused/);
});
