import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../public/data");

function read(name) {
  return JSON.parse(readFileSync(join(dataDir, name), "utf8"));
}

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
  assert.equal(incidents.length, 946);
  assert.equal(incidents.length, meta.incidentCount);
  assert.ok(incidents.some((incident) => incident.status === "claimed"));

  const months = monthlyTotals(incidents);
  assert.equal([...months.values()].reduce((sum, value) => sum + value, 0), 946);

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

test("overview analytics no longer publish velocity or sparkline widgets", () => {
  const analytics = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/charts/AnalyticsView.tsx"), "utf8");
  const model = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/charts/chartModel.ts"), "utf8");
  const shell = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../components/shell/ObservatoryApp.tsx"), "utf8");
  for (const source of [analytics, model, shell]) {
    assert.equal(/velocity|sparkline|sparkSeries/i.test(source), false);
  }
  assert.match(analytics, /Stacked by Country/);
  assert.match(analytics, /Stacked by Industry/);
  assert.match(shell, /Published incidents/);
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

