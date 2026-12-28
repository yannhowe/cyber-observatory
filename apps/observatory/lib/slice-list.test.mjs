import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

register(
  `data:text/javascript,${encodeURIComponent(`
    export async function resolve(specifier, context, nextResolve) {
      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        !/\\.(ts|tsx|mjs|js|json)$/.test(specifier)
      ) {
        try {
          return await nextResolve(specifier + ".ts", context);
        } catch {
          return nextResolve(specifier, context);
        }
      }
      return nextResolve(specifier, context);
    }
  `)}`,
  pathToFileURL("./"),
);

const { incidentsForIds, marketBackLabel, marketListTitle } = await import("./market-list.ts");

const root = dirname(fileURLToPath(import.meta.url));
const incidents = JSON.parse(readFileSync(join(root, "../public/data/incidents.json"), "utf8"));

test("chart slice members resolve to every matching incident, not only the first id", () => {
  const sample = incidents.filter((incident) => incident.markets.includes("SG")).slice(0, 4);
  assert.ok(sample.length > 1);
  const ids = sample.map((incident) => incident.id);
  const listed = incidentsForIds(incidents, ids);
  assert.equal(listed.length, ids.length);
  assert.deepEqual(
    listed.map((incident) => incident.id).sort(),
    [...ids].sort(),
  );
  assert.ok(listed.length > 1);
  assert.ok(listed.every((incident, index) => index === 0 || listed[index - 1].occurredAt >= incident.occurredAt));
});

test("a one-incident slice still lists that incident instead of skipping the list", () => {
  const only = incidents[0];
  const listed = incidentsForIds(incidents, [only.id]);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].id, only.id);
  assert.equal(marketListTitle("Singapore", 1), "Singapore · 1 incident");
  assert.equal(marketBackLabel("Singapore", 1), "Back to Singapore (1)");
});

test("Analytics slice clicks open a group list and keep Back to the slice", () => {
  const analytics = readFileSync(join(root, "../components/charts/AnalyticsView.tsx"), "utf8");
  const app = readFileSync(join(root, "../components/shell/ObservatoryApp.tsx"), "utf8");
  const drawer = readFileSync(join(root, "../components/shell/DetailDrawer.tsx"), "utf8");
  const types = readFileSync(join(root, "types.ts"), "utf8");
  assert.match(types, /kind: "group"/);
  assert.match(types, /incidentIds: string\[\]/);
  assert.match(analytics, /kind: "group"/);
  assert.match(analytics, /incidentIds: members/);
  assert.match(analytics, /setBrush\(members\)/);
  assert.doesNotMatch(analytics, /kind: "incident", id: members\[0\]/);
  assert.doesNotMatch(analytics, /if \(members\[0\]\) onSelect/);
  assert.match(analytics, /params.dataType === "edge"/);
  assert.match(app, /selection.kind === "group"/);
  assert.match(app, /selectSlice\(selection.title, selection.incidentIds/);
  assert.match(app, /incidentsForIds\(incidents, selectedGroup.incidentIds\)/);
  assert.match(app, /selectListedIncident/);
  assert.match(drawer, /Matches your filters\. Latest first\./);
  assert.match(drawer, /onBackToMarket/);
  assert.match(drawer, /marketListTitle/);
  assert.match(drawer, /w-full min-w-0/);
  assert.match(drawer, /sm:max-w-md/);
  assert.match(drawer, /overflow-x-hidden/);
  assert.match(drawer, /max-h-\[88dvh\]/);
  assert.match(drawer, /side=\{compact \? "bottom" : "right"\}/);
  const css = readFileSync(join(root, "../app/globals.css"), "utf8");
  assert.match(css, /max-width:\s*100vw/);
  assert.match(css, /max-height:\s*480px/);
});
