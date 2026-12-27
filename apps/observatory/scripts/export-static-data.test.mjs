import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../public/data");

function read(name) {
  return JSON.parse(readFileSync(join(dataDir, name), "utf8"));
}

test("export writes the required static files from real incidents", () => {
  const incidents = read("incidents.json");
  const markets = read("markets.json");
  const graph = read("graph.json");
  const timeline = read("timeline.json");
  const meta = read("meta.json");

  assert.equal(incidents.length, 12);
  assert.equal(markets.length, 13);
  assert.equal(meta.incidentCount, 12);
  assert.equal(meta.marketCount, 13);
  assert.equal(meta.basePath, "/cyber-observatory");
  assert.ok(graph.nodes.length > 0);
  assert.ok(timeline.buckets.length > 0);
  assert.ok(incidents.every((incident) => incident.actors.length === 0));
  assert.ok(incidents.every((incident) => incident.cves.length === 0));
  assert.ok(incidents.every((incident) => incident.taxonomy.length === 0));
  assert.ok(incidents.every((incident) => incident.sources.length > 0));
  assert.ok(incidents.some((incident) => incident.id === "fmg-2026"));
});
