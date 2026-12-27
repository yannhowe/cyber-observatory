import test from "node:test";
import assert from "node:assert/strict";
import {
  buildVisibleGraph,
  crossCategoryMinWeight,
  filterByNodeTypes,
  relatedIncidents,
} from "./graphModel.ts";

function incident(partial) {
  return {
    id: "one",
    incidentCode: "INC-2026-0001",
    name: "One",
    markets: ["SG"],
    sectors: ["Information"],
    eventTypes: ["Data Breach"],
    severity: "",
    confidence: "high",
    occurredAt: "2026-01-01",
    summary: "Recorded breach.",
    sources: [{ title: "Notice", url: "https://example.test/one", publisher: "CERT", reportCode: "RPT-2026-0001" }],
    taxonomy: [],
    actors: [],
    cves: [],
    geo: [],
    status: "confirmed",
    severityRationale: "",
    organisations: [{ id: "org-one", name: "Org One", sector: "Information" }],
    citations: [],
    technicalDetails: {
      initialAccess: "",
      attackVector: "",
      malwareFamily: "",
      ransomwareGroup: "",
      exploitedCves: [],
      cveEnrichment: [],
      mitreTechniques: [],
      affectedSystems: [],
      impactNotes: "",
      postMortems: [],
    },
    controlCategories: [],
    affectedIndividuals: null,
    affectedIndividualsNote: "",
    ...partial,
  };
}

function emptyExport() {
  return { nodes: [], edges: [] };
}

function edgeOf(graph, type, source, target) {
  return graph.edges.find((edge) => edge.type === type && edge.source === source && edge.target === target);
}

test("cross-category edges use shared-incident weights and never invent missing pairs", () => {
  const incidents = [
    incident({
      id: "alpha",
      name: "Alpha",
      actors: ["UNC3886"],
      markets: ["SG"],
      sectors: ["Information"],
      eventTypes: ["Intrusion"],
      organisations: [{ id: "alpha-org", name: "Alpha Org", sector: "Information" }],
      controlCategories: ["network"],
      taxonomy: [{ type: "attack", id: "T1190", label: "Exploit Public-Facing Application", mode: "inferred" }],
      cves: ["CVE-2026-0001"],
    }),
    incident({
      id: "beta",
      name: "Beta",
      actors: ["UNC3886"],
      markets: ["SG"],
      sectors: ["Information"],
      eventTypes: ["Intrusion"],
      organisations: [{ id: "beta-org", name: "Beta Org", sector: "Information" }],
      controlCategories: ["network"],
    }),
    incident({
      id: "gamma",
      name: "Gamma",
      actors: [],
      markets: ["AU"],
      sectors: ["Healthcare"],
      eventTypes: ["Ransomware"],
      organisations: [{ id: "gamma-org", name: "Gamma Org", sector: "Healthcare" }],
      controlCategories: ["application"],
    }),
  ];

  const graph = buildVisibleGraph(emptyExport(), incidents);

  assert.equal(edgeOf(graph, "targets-sector", "actor:UNC3886", "sector:Information")?.weight, 2);
  assert.equal(edgeOf(graph, "active-in", "actor:UNC3886", "market:SG")?.weight, 2);
  assert.equal(edgeOf(graph, "uses-method", "actor:UNC3886", "event:Intrusion")?.weight, 2);
  assert.equal(edgeOf(graph, "targeted", "actor:UNC3886", "organisation:alpha-org")?.weight, 1);
  assert.equal(edgeOf(graph, "exploits", "actor:UNC3886", "cve:CVE-2026-0001")?.weight, 1);
  assert.equal(edgeOf(graph, "uses-technique", "actor:UNC3886", "taxonomy:attack:T1190")?.weight, 1);
  assert.equal(edgeOf(graph, "in-sector", "organisation:alpha-org", "sector:Information")?.weight, 1);
  assert.equal(edgeOf(graph, "based-in", "organisation:alpha-org", "market:SG")?.weight, 1);
  assert.equal(edgeOf(graph, "control-category", "incident:alpha", "control:network")?.weight, 1);
  assert.equal(edgeOf(graph, "mitigated-by", "event:Intrusion", "control:network")?.weight, 2);
  assert.equal(edgeOf(graph, "exposed-to", "sector:Information", "event:Intrusion")?.weight, 2);
  assert.equal(edgeOf(graph, "affected-sector", "market:SG", "sector:Information")?.weight, 2);

  assert.equal(edgeOf(graph, "targets-sector", "actor:UNC3886", "sector:Healthcare"), undefined);
  assert.equal(edgeOf(graph, "active-in", "actor:UNC3886", "market:AU"), undefined);
  assert.equal(edgeOf(graph, "mitigated-by", "event:Ransomware", "control:network"), undefined);
  assert.ok(graph.nodes.some((node) => node.id === "control:network" && node.type === "controlCategory"));
  assert.equal(graph.nodes.some((node) => node.id === "control:unclassified"), false);
});

test("dense market-sector and sector-event links stay at weight 2 or more on a large unfiltered set", () => {
  const incidents = [];
  for (let index = 0; index < 30; index += 1) {
    incidents.push(
      incident({
        id: `pair-${index}`,
        name: `Pair ${index}`,
        markets: ["SG"],
        sectors: ["Information"],
        eventTypes: ["Data Breach"],
        organisations: [{ id: `org-${index}`, name: `Org ${index}`, sector: "Information" }],
      }),
    );
  }
  incidents.push(
    incident({
      id: "solo",
      name: "Solo",
      markets: ["AU"],
      sectors: ["Healthcare"],
      eventTypes: ["Ransomware"],
      organisations: [{ id: "solo-org", name: "Solo Org", sector: "Healthcare" }],
    }),
  );

  assert.equal(crossCategoryMinWeight(incidents.length), 2);
  const graph = buildVisibleGraph(emptyExport(), incidents);
  assert.equal(edgeOf(graph, "affected-sector", "market:SG", "sector:Information")?.weight, 30);
  assert.equal(edgeOf(graph, "exposed-to", "sector:Information", "event:Data Breach")?.weight, 30);
  assert.equal(edgeOf(graph, "affected-sector", "market:AU", "sector:Healthcare"), undefined);
  assert.equal(edgeOf(graph, "exposed-to", "sector:Healthcare", "event:Ransomware"), undefined);
});

test("a small filtered slice keeps weight-1 market-sector and sector-event links", () => {
  const incidents = [
    incident({
      id: "solo",
      name: "Solo",
      markets: ["AU"],
      sectors: ["Healthcare"],
      eventTypes: ["Ransomware"],
      organisations: [{ id: "solo-org", name: "Solo Org", sector: "Healthcare" }],
    }),
  ];
  assert.equal(crossCategoryMinWeight(1), 1);
  const graph = buildVisibleGraph(emptyExport(), incidents);
  assert.equal(edgeOf(graph, "affected-sector", "market:AU", "sector:Healthcare")?.weight, 1);
  assert.equal(edgeOf(graph, "exposed-to", "sector:Healthcare", "event:Ransomware")?.weight, 1);
});

test("hiding incident nodes leaves a connected multi-category graph", () => {
  const incidents = [
    incident({
      id: "alpha",
      actors: ["UNC3886"],
      controlCategories: ["network"],
      eventTypes: ["Intrusion"],
    }),
    incident({
      id: "beta",
      name: "Beta",
      actors: ["UNC3886"],
      organisations: [{ id: "org-two", name: "Org Two", sector: "Information" }],
      controlCategories: ["network"],
      eventTypes: ["Intrusion"],
    }),
  ];
  const graph = buildVisibleGraph(emptyExport(), incidents);
  const hidden = filterByNodeTypes(graph, ["organisation", "sector", "market", "eventType", "controlCategory", "actor"]);
  assert.equal(hidden.nodes.some((node) => node.type === "incident"), false);
  assert.ok(hidden.edges.length > 0);
  assert.ok(hidden.edges.some((edge) => edge.type === "based-in"));
  assert.ok(hidden.edges.some((edge) => edge.type === "mitigated-by"));
  assert.ok(hidden.edges.some((edge) => edge.type === "targets-sector"));
  const linked = new Set(hidden.edges.flatMap((edge) => [edge.source, edge.target]));
  assert.ok(hidden.nodes.filter((node) => linked.has(node.id)).length >= 4);

  const sector = hidden.nodes.find((node) => node.id === "sector:Information");
  assert.ok(sector);
  const related = relatedIncidents(sector, incidents, hidden);
  assert.deepEqual(
    related.map((item) => item.id).sort(),
    ["alpha", "beta"],
  );
});
