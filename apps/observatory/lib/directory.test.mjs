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

const {
  actorKey,
  buildAdversaryRows,
  buildCompanyRows,
  buildIncidentRows,
  buildReportRows,
  filterDirectoryRows,
  incidentsForActor,
  incidentsForOrganisation,
  rowsToCsv,
  sortDirectoryRows,
} = await import("./directory.ts");
const { uniqueVictimOrganisations } = await import("./metrics.ts");

const root = dirname(fileURLToPath(import.meta.url));
const incidents = JSON.parse(readFileSync(join(root, "../public/data/incidents.json"), "utf8"));

test("directory incident rows expose public codes, victim orgs, and recorded people counts", () => {
  const rows = buildIncidentRows(incidents);
  assert.equal(rows.length, incidents.length);
  assert.match(rows[0].incidentCode, /^INC-\d{4}-\d{4}$/);
  assert.ok(rows.some((row) => row.victimOrg && row.victimOrg !== "—"));
  assert.ok(rows.every((row) => row.affectedIndividuals == null || row.affectedIndividuals > 0));
});

test("company rows reuse the unique victim organisation key", () => {
  const rows = buildCompanyRows(incidents);
  assert.equal(rows.length, uniqueVictimOrganisations(incidents));
  assert.ok(rows.every((row) => row.incidentCount >= 1));
  const sample = rows.find((row) => row.incidentCount > 1) ?? rows[0];
  assert.equal(incidentsForOrganisation(incidents, sample.key).length, sample.incidentCount);
});

test("adversary rows include only named actors", () => {
  const rows = buildAdversaryRows(incidents);
  assert.ok(rows.length > 0);
  assert.ok(rows.length < incidents.length);
  const named = new Set(incidents.flatMap((incident) => (incident.actors ?? []).map(actorKey).filter(Boolean)));
  assert.equal(rows.length, named.size);
  const sample = rows[0];
  assert.equal(incidentsForActor(incidents, sample.key).length, sample.incidentCount);
});

test("source report rows cover cited RPT codes and outbound URLs", () => {
  const rows = buildReportRows(incidents);
  assert.ok(rows.length >= incidents.length);
  assert.ok(rows.some((row) => /^RPT-\d{4}-\d{4}$/.test(row.reportCode)));
  assert.ok(rows.every((row) => !row.url || /^https?:\/\//.test(row.url)));
  assert.ok(rows.every((row) => row.incidentCode && row.incidentTitle));
});

test("directory search, sort, and CSV export stay on the current table", () => {
  const companies = buildCompanyRows(incidents);
  const searched = filterDirectoryRows(companies, companies[0].name.slice(0, 4));
  assert.ok(searched.length >= 1);
  const sorted = sortDirectoryRows(companies, "incidentCount", "desc");
  assert.ok(sorted[0].incidentCount >= sorted.at(-1).incidentCount);
  const csv = rowsToCsv(
    [
      { key: "name", label: "Company" },
      { key: "incidentCount", label: "Incidents" },
    ],
    searched,
  );
  assert.match(csv, /^Company,Incidents\n/);
});

test("session and shell accept ?view=directory and keep Graph routing", () => {
  const session = readFileSync(join(root, "session.ts"), "utf8");
  const app = readFileSync(join(root, "../components/shell/ObservatoryApp.tsx"), "utf8");
  const types = readFileSync(join(root, "types.ts"), "utf8");
  const palette = readFileSync(join(root, "../components/shell/CommandPalette.tsx"), "utf8");
  const views = readFileSync(join(root, "view.ts"), "utf8");
  assert.match(views, /"directory"/);
  assert.match(views, /"graph"/);
  assert.match(session, /parseView/);
  assert.match(types, /"directory"/);
  assert.match(types, /"graph"/);
  assert.match(app, /view === "directory"/);
  assert.match(app, /view === "graph"/);
  assert.match(app, /label: "Directory"/);
  assert.match(app, /label: "Graph"/);
  assert.match(palette, /onView\("graph"\)/);
  assert.match(palette, /onView\("directory"\)/);
  assert.match(app, /uniqueVictimOrganisations/);
  assert.match(app, /ActivityTicker/);
  assert.match(app, /<DirectoryView[\s\S]*incidents=\{incidents\}/);
});

test("directory rows follow the From and Through window", () => {
  const jpac = new Set(JSON.parse(readFileSync(join(root, "jpac-markets.json"), "utf8")));
  const windowed = incidents.filter(
    (incident) =>
      incident.occurredAt >= "2026-01-01" &&
      incident.occurredAt <= "2026-06-30" &&
      incident.markets.some((market) => jpac.has(market)),
  );
  const rows = buildIncidentRows(windowed);
  const filters = readFileSync(join(root, "filters.ts"), "utf8");
  assert.match(filters, /filters\.from && incident\.occurredAt < filters\.from/);
  assert.ok(windowed.length > 0);
  assert.ok(windowed.length < incidents.length);
  assert.equal(rows.length, windowed.length);
  assert.ok(rows.every((row) => row.date >= "2026-01-01" && row.date <= "2026-06-30"));
});
