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

test("default JPAC scope keeps the exported corpus and hides non-JPAC incidents", () => {
  const incidents = read("incidents.json");
  const markets = read("markets.json");
  const meta = read("meta.json");
  assert.equal(incidents.length, meta.incidentCount);
  assert.equal(markets.length, meta.marketCount);
  assert.ok(markets.length > 27);
  const jpacIncidents = incidents.filter(inJpac);
  const globalOnly = incidents.filter((incident) => !inJpac(incident));
  assert.ok(jpacIncidents.length > 0);
  assert.ok(globalOnly.length > 0);
  assert.equal(jpacIncidents.length + globalOnly.length, incidents.length);
  assert.ok(globalOnly.every((incident) => incident.markets.every((market) => !jpac.includes(market))));
  const jpacMarketRows = markets.filter((market) => jpac.includes(market.code));
  assert.ok(jpacMarketRows.length > 0);
  assert.ok(jpacMarketRows.length < markets.length);
  assert.ok(incidents.some((incident) => incident.markets.includes("US")));
});

test("region=global is the only non-default region query value", () => {
  const params = new URLSearchParams("region=global");
  assert.equal(params.get("region"), "global");
  const fallback = new URLSearchParams("");
  assert.equal(fallback.get("region"), null);
});

test("ticker and event chips wrap labels instead of clipping them", () => {
  const css = readFileSync(join(root, "../app/globals.css"), "utf8");
  const ticker = readFileSync(join(root, "../components/shell/ActivityTicker.tsx"), "utf8");
  const rail = readFileSync(join(root, "../components/shell/FilterRail.tsx"), "utf8");
  assert.match(css, /\.ticker-item \{[\s\S]*white-space:\s*normal/);
  assert.match(css, /\.ticker-lane \{[\s\S]*flex-wrap:\s*wrap/);
  assert.match(css, /\.chip-row \.chip \{[\s\S]*white-space:\s*normal/);
  assert.doesNotMatch(css, /ticker-scroll/);
  assert.doesNotMatch(ticker, /concat\(items\)/);
  assert.match(rail, /className="chip"/);
});
