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
  const sources = read("sources.json");

  assert.ok(incidents.length > 47);
  assert.equal(incidents.length, meta.incidentCount);
  assert.equal(markets.length, 27);
  assert.equal(markets.length, meta.marketCount);
  assert.equal(meta.basePath, "/cyber-observatory");
  assert.equal(meta.schemaVersion, "1.5.0");
  assert.equal(sources.length, meta.sourceCount);
  assert.equal(incidents.length, 684);
  assert.ok(incidents.every((incident) => /^INC-\d{4}-\d{4}$/.test(incident.incidentCode)));
  assert.ok(incidents.every((incident) => incident.sources.every((source) => /^RPT-\d{4}-\d{4}$/.test(source.reportCode))));
  assert.equal(new Set(incidents.map((incident) => incident.incidentCode)).size, incidents.length);
  assert.ok(Array.isArray(meta.redirects) && meta.redirects.length === 3);
  assert.ok(incidents.every((incident) => Array.isArray(incident.controlCategories)));
  assert.ok(graph.nodes.length > 0);
  assert.ok(timeline.buckets.length > 0);
  assert.ok(incidents.every((incident) => incident.sources.length > 0));
  assert.ok(incidents.every((incident) => incident.technicalDetails));
  assert.ok(incidents.some((incident) => incident.id === "fmg-2026"));
  for (const code of ["SG", "MY", "TH", "ID", "PH", "VN", "TW", "HK", "KR", "JP", "AU", "NZ", "KH"]) {
    assert.ok(markets.some((market) => market.code === code));
  }
  assert.ok(markets.find((market) => market.code === "PH")?.incidentCount > 0);
  assert.ok(markets.find((market) => market.code === "VN")?.incidentCount > 0);
  assert.ok(markets.find((market) => market.code === "KH")?.incidentCount > 0);
  assert.ok(incidents.some((incident) => incident.status === "claimed" && incident.confidence === "low"));
  assert.ok(incidents.some((incident) => incident.id === "cambodia-banks-nbc-2026" && incident.status === "confirmed"));
  assert.ok(incidents.some((incident) => incident.id === "nguyen-tri-phuong-hospital-2026"));
  assert.ok(incidents.every((incident) => incident.status !== "claimed" || /unverified|claim/i.test(incident.summary)));
  assert.equal(incidents.some((incident) => incident.markets.includes("US")), false);
  assert.ok(incidents.every((incident) => incident.markets.every((market) => ["JP", "KR", "TW", "HK", "MO", "CN", "SG", "MY", "ID", "TH", "VN", "PH", "KH", "LA", "MM", "BN", "TL", "AU", "NZ", "IN", "PK", "BD", "LK", "NP", "MN", "PG", "FJ"].includes(market))));
  assert.ok(incidents.some((incident) => incident.markets.includes("SG") && incident.geo[0]?.lat != null));
  assert.ok(incidents.every((incident) => incident.sources.every((source) => !/example\.org/i.test(source.url))));
  assert.ok(incidents.every((incident) => !/harbourline|fixture/i.test(`${incident.id} ${incident.name}`)));
});

test("export writes configured crawl sources with health-check status", () => {
  const sources = read("sources.json");
  const meta = read("meta.json");
  assert.equal(sources.length, 51);
  assert.equal(meta.sourceCount, 51);
  assert.ok(sources.every((source) => source.id && source.name && source.market && source.category && source.status));
  assert.ok(sources.every((source) => /^https?:\/\//.test(source.url)));
  assert.ok(sources.every((source) => ["active", "partial", "unavailable"].includes(source.status)));
  assert.ok(sources.every((source) => ["CERT", "Regulator", "News", "Dataset", "Aggregator"].includes(source.category)));
  assert.ok(sources.some((source) => source.name === "SingCERT" && source.category === "CERT" && source.market === "SG"));
  assert.ok(sources.some((source) => source.name === "RansomLook" && source.category === "Aggregator"));
  assert.ok(sources.some((source) => source.name === "UMD CISSM Cyber Events Database" && source.category === "Dataset"));
  assert.ok(sources.some((source) => source.name === "TWCERT/CC"));
  assert.ok(sources.some((source) => source.name === "CNA" && source.category === "News"));
  assert.equal(sources.filter((source) => source.status === "active").length, 31);
  assert.equal(new Set(sources.map((source) => source.id)).size, sources.length);
});

test("export reads later assertion inserts and publishes evidenced technical fields", () => {
  const incidents = read("incidents.json");
  const graph = read("graph.json");
  const dcs = incidents.find((incident) => incident.id === "dcs-card-centre-2026");
  const bunnings = incidents.find((incident) => incident.id === "bunnings-2026");
  const parking = incidents.find((incident) => incident.id === "parking-sg-2026");
  const telcos = incidents.find((incident) => incident.id === "unc3886-singapore-telcos-2025");
  const mmh = incidents.find((incident) => incident.id === "manage-my-health-2025");

  assert.match(dcs.technicalDetails.initialAccess, /API endpoints/i);
  assert.match(bunnings.technicalDetails.initialAccess, /system vulnerability/i);
  assert.equal(parking.severity, "critical");
  assert.equal(telcos.severity, "");
  assert.deepEqual(telcos.actors, ["UNC3886"]);
  assert.deepEqual(mmh.actors, ["Kazu"]);
  assert.ok(dcs.taxonomy.some((term) => term.id === "T1190" && term.mode === "inferred"));
  assert.ok(incidents.every((incident) => incident.cves.length === 0));
  assert.ok(incidents.every((incident) => Array.isArray(incident.technicalDetails.cveEnrichment)));
  assert.ok(graph.nodes.every((node) => node.type !== "cve" || incidents.some((incident) => incident.cves.includes(node.label))));
  assert.equal(graph.nodes.filter((node) => node.type === "cve").length, 0);
  assert.ok(graph.nodes.some((node) => node.type === "controlCategory"));
  assert.ok(graph.edges.some((edge) => edge.type === "affected-sector" && edge.weight >= 2));
  assert.ok(graph.edges.some((edge) => edge.type === "based-in"));
  assert.ok(graph.nodes.some((node) => node.type === "actor" && node.label === "UNC3886"));
  assert.ok(graph.nodes.some((node) => node.type === "actor" && node.label === "Kazu"));
  assert.ok(
    graph.edges.some(
      (edge) => edge.source === "incident:unc3886-singapore-telcos-2025" && edge.target === "actor:UNC3886",
    ),
  );
  assert.ok(incidents.filter((incident) => incident.technicalDetails.postMortems.length > 0).length >= 8);
});

test("canonical event types keep Bank Indonesia on the shared Denial of Service hub", () => {
  const incidents = read("incidents.json");
  const graph = read("graph.json");
  const bank = incidents.find((incident) => incident.incidentCode === "INC-2025-0064");
  const square = incidents.find((incident) => incident.id === "umd-square-enix-2025-03-26-a1d2f3b4");
  assert.ok(bank);
  assert.deepEqual(bank.eventTypes, ["Disruptive", "External Denial of Service"]);
  assert.deepEqual(square.eventTypes, ["Disruptive", "External Denial of Service"]);
  assert.equal(
    incidents.some((incident) => incident.eventTypes.includes("External Denial Of Service")),
    false,
  );
  const denial = incidents.filter((incident) => incident.eventTypes.includes("External Denial of Service"));
  assert.ok(denial.length > 2);
  assert.ok(denial.some((incident) => incident.incidentCode === "INC-2025-0064"));
  assert.ok(denial.some((incident) => incident.id === square.id));
  assert.equal(graph.nodes.some((node) => node.id === "event:External Denial Of Service"), false);
  const linked = graph.edges
    .filter((edge) => edge.target === "event:External Denial of Service" && edge.source.startsWith("incident:"))
    .map((edge) => edge.source);
  assert.equal(linked.length, denial.length);
  assert.ok(linked.includes("incident:umd-bank-indonesia-2025-03-19-a1c3e5b7"));
  assert.ok(linked.includes("incident:umd-square-enix-2025-03-26-a1d2f3b4"));
});

test("affectedIndividuals is populated only from explicit cited people counts", () => {
  const incidents = read("incidents.json");
  const dcs = incidents.find((incident) => incident.id === "dcs-card-centre-2026");
  const fmg = incidents.find((incident) => incident.id === "fmg-2026");
  const icecream = incidents.find((incident) => incident.id === "icecream-media-2026");
  const taumata = incidents.find((incident) => incident.id === "taumata-arowai-2026");
  const reported = incidents.filter((incident) => incident.affectedIndividuals != null);

  assert.equal(dcs.affectedIndividuals, 22076);
  assert.match(dcs.affectedIndividualsNote, /22,076 individuals/);
  assert.equal(fmg.affectedIndividuals, null);
  assert.equal(icecream.affectedIndividuals, null);
  assert.equal(taumata.affectedIndividuals, null);
  assert.ok(reported.length > 0);
  assert.ok(
    incidents.every(
      (incident) =>
        incident.affectedIndividuals == null ||
        (Number.isInteger(incident.affectedIndividuals) && incident.affectedIndividuals > 0),
    ),
  );
});
