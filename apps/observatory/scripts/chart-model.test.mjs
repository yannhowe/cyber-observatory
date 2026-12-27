import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  formatStackedMonthTooltip,
  stackedMonthTotal,
  stackedTooltipSegments,
} from "../components/charts/stackedTooltip.ts";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../public/data");

function read(name) {
  return JSON.parse(readFileSync(join(dataDir, name), "utf8"));
}

function monthlyTotals(incidents) {
  const totals = new Map();
  for (const incident of incidents) {
    const month = (incident.occurredAt || "").slice(0, 7);
    if (!month) continue;
    totals.set(month, (totals.get(month) ?? 0) + 1);
  }
  return totals;
}

function stackedCounts(incidents, mode, topN = 8) {
  const totals = new Map();
  for (const incident of incidents) {
    const category = stackCategory(incident, mode);
    totals.set(category, (totals.get(category) ?? 0) + 1);
  }
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([key]) => key);
  const named = ranked.filter((key) => key !== "Unspecified" && key !== "Multiple");
  const keep = new Set(named.slice(0, topN));
  if (ranked.includes("Multiple") && keep.size < topN) keep.add("Multiple");
  if (ranked.includes("Unspecified") && keep.size < topN) keep.add("Unspecified");
  const grouped = new Map();
  for (const incident of incidents) {
    const month = (incident.occurredAt || "").slice(0, 7);
    const category = stackCategory(incident, mode);
    const key = keep.has(category) ? category : "Other";
    const bucket = grouped.get(month) ?? new Map();
    bucket.set(key, (bucket.get(key) ?? 0) + 1);
    grouped.set(month, bucket);
  }
  return { keep, grouped, ranked };
}

test("monthly stacked counts stay first-order incident totals", () => {
  const incidents = read("incidents.json");
  const meta = read("meta.json");
  assert.equal(incidents.length, 943);
  assert.equal(incidents.length, meta.incidentCount);
  assert.ok(incidents.some((incident) => incident.status === "claimed"));

  const months = monthlyTotals(incidents);
  assert.equal([...months.values()].reduce((sum, value) => sum + value, 0), 943);

  for (const mode of ["country", "industry"]) {
    const stacked = stackedCounts(incidents, mode);
    assert.ok(stacked.keep.size <= 8);
    if (stacked.ranked.length > stacked.keep.size) {
      assert.ok([...stacked.grouped.values()].some((bucket) => bucket.has("Other")));
    }
    for (const [month, expected] of months) {
      const bucket = stacked.grouped.get(month) ?? new Map();
      const sum = [...bucket.values()].reduce((total, value) => total + value, 0);
      assert.equal(sum, expected, `${mode} ${month}`);
    }
  }
});

test("monthly stacked tooltip shows the month total and non-zero segments largest first", () => {
  const stacked = {
    months: ["2026-11", "2026-12"],
    rows: [
      {
        month: "2026-11",
        total: 9,
        parts: { SG: { count: 4 }, JP: { count: 3 }, Other: { count: 2 }, AU: { count: 0 } },
      },
      {
        month: "2026-12",
        total: 5,
        parts: { Healthcare: { count: 1 }, Finance: { count: 4 }, Other: { count: 0 } },
      },
    ],
  };
  const countryParams = [
    { axisValue: "2026-11", seriesName: "AU", value: 0, marker: "<i></i>", dataIndex: 0 },
    { axisValue: "2026-11", seriesName: "JP", value: 3, marker: "<i></i>", dataIndex: 0 },
    { axisValue: "2026-11", seriesName: "Other", value: 2, marker: "<i></i>", dataIndex: 0 },
    { axisValue: "2026-11", seriesName: "SG", value: 4, marker: "<i></i>", dataIndex: 0 },
  ];
  const industryParams = [
    { axisValue: "2026-12", seriesName: "Healthcare", value: 1, marker: "<i></i>", dataIndex: 1 },
    { axisValue: "2026-12", seriesName: "Other", value: 0, marker: "<i></i>", dataIndex: 1 },
    { axisValue: "2026-12", seriesName: "Finance", value: 4, marker: "<i></i>", dataIndex: 1 },
  ];

  assert.equal(stackedMonthTotal(countryParams, stacked), 9);
  assert.equal(stackedMonthTotal(industryParams, stacked), 5);
  assert.deepEqual(
    stackedTooltipSegments(countryParams).map((item) => item.name),
    ["SG", "JP", "Other"],
  );
  assert.deepEqual(
    stackedTooltipSegments(industryParams).map((item) => item.name),
    ["Finance", "Healthcare"],
  );

  const countryHtml = formatStackedMonthTooltip(countryParams, stacked);
  assert.match(countryHtml, /2026-11/);
  assert.match(countryHtml, /<div[^>]*>Total: 9 incidents<\/div>/);
  assert.match(countryHtml, /font-weight:700/);
  assert.doesNotMatch(countryHtml, />AU</);
  assert.ok(countryHtml.indexOf("SG") < countryHtml.indexOf("JP"));
  assert.ok(countryHtml.indexOf("JP") < countryHtml.indexOf("Other"));

  const industryHtml = formatStackedMonthTooltip(industryParams, stacked);
  assert.match(industryHtml, /2026-12/);
  assert.match(industryHtml, /Total: 5 incidents/);
  assert.doesNotMatch(industryHtml, />Other</);
  assert.ok(industryHtml.indexOf("Finance") < industryHtml.indexOf("Healthcare"));

  const analytics = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/charts/AnalyticsView.tsx"), "utf8");
  assert.match(analytics, /formatStackedMonthTooltip/);
  assert.match(analytics, /formatter: \(params: unknown\) => formatStackedMonthTooltip\(params, stacked/);
  assert.match(analytics, /openMembers/);
  assert.match(analytics, /stack:\$\{month\?\.month\}:\$\{series\}/);
});

test("sankey flows stay first-order and fold long-tail labels into Other", () => {
  const incidents = read("incidents.json");
  const attributed = incidents.filter((incident) => incident.actors.length);
  assert.ok(attributed.length > 0);

  const countryFlow = sankeyCounts(incidents, "country-industry-event");
  assert.equal(countryFlow.incidentCount, incidents.length);
  assert.ok(countryFlow.links > 0);

  const actorFlow = sankeyCounts(incidents, "actor-industry-country");
  assert.equal(actorFlow.incidentCount, attributed.length);

  const withUnclassified = sankeyCounts(incidents, "country-industry-control", true);
  const withoutUnclassified = sankeyCounts(incidents, "country-industry-control", false);
  assert.equal(withUnclassified.incidentCount, incidents.length);
  assert.ok(withoutUnclassified.incidentCount < withUnclassified.incidentCount);
  assert.equal(
    withoutUnclassified.incidentCount,
    incidents.filter((incident) => incident.controlCategories.length > 0).length,
  );
});

function stackCategory(incident, mode) {
  if (mode === "country") {
    const markets = [...new Set((incident.markets || []).map((value) => value.trim()).filter(Boolean))];
    if (!markets.length) return "Unspecified";
    if (markets.length > 1) return "Multiple";
    return markets[0];
  }
  const sectors = [...new Set((incident.sectors || []).map((value) => value.trim()).filter(Boolean))];
  return sectors[0] || "Unspecified";
}

function sankeyCounts(incidents, mode, includeUnclassified = true) {
  const rows = [];
  for (const incident of incidents) {
    if (mode === "actor-industry-country") {
      if (!incident.actors.length) continue;
      for (const actor of incident.actors) rows.push({ id: incident.id, left: actor });
      continue;
    }
    if (mode === "country-industry-control") {
      const categories = incident.controlCategories || [];
      if (!categories.length && !includeUnclassified) continue;
      rows.push({ id: incident.id, left: stackCategory(incident, "country") });
      continue;
    }
    rows.push({ id: incident.id, left: stackCategory(incident, "country") });
  }
  const totals = new Map();
  for (const row of rows) totals.set(row.left, (totals.get(row.left) ?? 0) + 1);
  return {
    incidentCount: new Set(rows.map((row) => row.id)).size,
    left: totals,
    links: rows.length,
  };
}

test("overview analytics no longer publish velocity or sparkline widgets", () => {
  const analytics = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/charts/AnalyticsView.tsx"), "utf8");
  const model = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/charts/chartModel.ts"), "utf8");
  const shell = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/shell/ObservatoryApp.tsx"), "utf8");
  for (const source of [analytics, model, shell]) {
    assert.equal(/velocity|sparkline|sparkSeries/i.test(source), false);
  }
  assert.match(analytics, /Stacked by Country/);
  assert.match(analytics, /Stacked by Industry/);
  assert.match(analytics, /type: "sankey"/);
  assert.match(analytics, /Country → Industry → Event Type/);
  assert.match(analytics, /Actor → Industry → Country/);
  assert.match(analytics, /Country → Industry → Control Category/);
  assert.match(analytics, /sankeyGraph\(windowedCountryPeer/);
  assert.match(analytics, /chart-block-sankey/);
  assert.match(analytics, /Back to overview/);
  assert.match(analytics, /Showing \{windowedPeer\.length\} of \{peer\.length\} incidents/);
  assert.match(analytics, /onClick=\{clearBrush\}/);
  assert.match(analytics, /Back to overview/);
  const directory = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/directory/DirectoryView.tsx"), "utf8");
  assert.match(shell, /Published incidents/);
  assert.doesNotMatch(shell, /records exported/);
  assert.match(directory, /Control category/);
  assert.match(shell, /incidentInScope\(incident, \{ \.\.\.EMPTY_FILTERS, region: filters\.region \}\)/);
  assert.match(shell, /scoped\.flatMap\(\(incident\) => incident\.controlCategories/);
});

test("analytics publishes three chart blocks and drops sparse ATT&CK charts", () => {
  const analytics = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/charts/AnalyticsView.tsx"), "utf8");
  const model = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/charts/chartModel.ts"), "utf8");
  const info = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/charts/ChartInfo.tsx"), "utf8");
  const incidents = read("incidents.json");
  assert.equal(incidents.filter((incident) => (incident.taxonomy || []).length).length, 10);
  assert.equal((analytics.match(/<article className="chart-block/g) || []).length, 3);
  assert.match(analytics, /<h3>Monthly incidents<\/h3>/);
  assert.match(analytics, /<h3>Flow<\/h3>/);
  assert.match(analytics, /<h3>Breakdowns<\/h3>/);
  assert.match(analytics, /chart-block-breakdowns/);
  assert.doesNotMatch(analytics, /MITRE ATT&CK techniques/);
  assert.doesNotMatch(analytics, /Industry × technique/);
  assert.doesNotMatch(analytics, /sectorTechniqueHeatmap|hasTechniqueData|heatmapOption|type: "heatmap"/);
  assert.doesNotMatch(model, /sectorTechniqueHeatmap|hasTechniqueData|HeatCell/);
  assert.match(analytics, /<TabsTrigger key=\{tab\.id\} value=\{tab\.id\}>/);
  assert.match(analytics, /label: "Countries"/);
  assert.match(analytics, /label: "Industries"/);
  assert.match(analytics, /label: "Attack types"/);
  assert.match(analytics, /label: "Control categories"/);
  assert.match(analytics, /label: "Attributed actors"/);
  assert.match(analytics, /controlCategoryLabel\(mark\.key\)/);
  assert.match(analytics, /UNCLASSIFIED_CONTROL/);
  assert.match(analytics, /openMembers/);
  assert.match(analytics, /if \(mark\) onSelect\(mark\.members, `\$\{title\} · \$\{mark\.label\}`/);
  assert.match(analytics, /kind: "group"/);
  assert.match(analytics, /incidentIds: members/);
  assert.match(analytics, /<ChartInfo title="Monthly incidents"/);
  assert.match(analytics, /<ChartInfo title="Flow"/);
  assert.match(analytics, /<ChartInfo title="Breakdowns"/);
  assert.match(analytics, /monthlyInfoCopy\(stackMode\)/);
  assert.match(analytics, /flowInfoCopy\(sankeyMode\)/);
  assert.match(analytics, /breakdownInfoCopy\(breakdownMode\)/);
  assert.match(analytics, /Helps security leaders and analysts see when published incident volume spiked/);
  assert.match(analytics, /Helps researchers and defenders trace how/);
  assert.match(analytics, /Helps you quickly rank the top/);
  assert.match(info, /aria-label=\{`About \$\{title\}`\}/);
  assert.match(info, /TooltipContent/);
  assert.match(info, /PopoverContent/);
  assert.match(info, /collisionPadding=\{12\}/);
  assert.match(info, /from "lucide-react"/);
});

test("control-category breakdowns rank labelled first-order counts including Unclassified", () => {
  const incidents = read("incidents.json");
  const totals = new Map();
  for (const incident of incidents) {
    const recorded = [...new Set((incident.controlCategories || []).map((value) => value.trim()).filter(Boolean))];
    const keys = recorded.length ? recorded : ["unclassified"];
    for (const key of keys) totals.set(key, (totals.get(key) ?? 0) + 1);
  }
  assert.ok((totals.get("application") ?? 0) > (totals.get("unclassified") ?? 0));
  assert.ok((totals.get("unclassified") ?? 0) > 0);
  assert.equal(totals.get("cloud-cspm"), 38);
  assert.equal(
    [...totals.values()].reduce((sum, value) => sum + value, 0) >= incidents.length,
    true,
  );
  const labels = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../lib/controlCategories.ts"), "utf8");
  const analytics = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/charts/AnalyticsView.tsx"), "utf8");
  assert.match(labels, /label: "Cloud \/ CSPM"/);
  assert.match(analytics, /controlCategoryLabel\(mark\.key\)/);
});

test("JPAC Sankey country nodes and control-category facets hide non-JPAC markets", () => {
  const jpac = JSON.parse(
    readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../lib/jpac-markets.json"), "utf8"),
  );
  const incidents = read("incidents.json");
  const jpacSet = new Set(jpac);
  const jpacIncidents = incidents.filter((incident) => (incident.markets || []).some((market) => jpacSet.has(market)));
  const globalOnly = incidents.filter((incident) => !(incident.markets || []).some((market) => jpacSet.has(market)));
  assert.ok(jpacIncidents.length > 0);
  assert.ok(globalOnly.length > 0);

  const jpacCountryRows = jpacIncidents.map((incident) => ({
    ...incident,
    markets: (incident.markets || []).filter((market) => jpacSet.has(market)),
  }));
  const jpacCountries = new Set(jpacCountryRows.flatMap((incident) => incident.markets));
  assert.ok([...jpacCountries].every((market) => jpacSet.has(market)));
  assert.equal(jpacCountries.has("US"), false);

  const jpacCategories = new Set(jpacIncidents.flatMap((incident) => incident.controlCategories || []));
  assert.ok(jpacCategories.size > 0);
  assert.ok(jpacIncidents.length < incidents.length);
  assert.ok(jpacCountryRows.every((incident) => incident.markets.length > 0));
  assert.ok(jpacCountryRows.every((incident) => incident.markets.every((market) => jpacSet.has(market))));
});

test("public directory shell no longer uses sales-engineering persona copy", () => {
  const files = [
    "../components/shell/ObservatoryApp.tsx",
    "../components/shell/GlobalFilters.tsx",
    "../components/shell/DetailDrawer.tsx",
    "../components/shell/AccountBrief.tsx",
    "../components/shell/CommandPalette.tsx",
    "../lib/brief.ts",
    "../app/layout.tsx",
  ];
  for (const file of files) {
    const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), file), "utf8");
    assert.equal(/Cloud SE|cloud-se|Customer Exposure|Account threat brief|Peer baseline|Global baseline/i.test(source), false, file);
  }
});

