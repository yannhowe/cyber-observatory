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

const { commandTokenFilter, incidentMatchesSearch, paletteIncidentKeywords, paletteIncidentValue } =
  await import("./search.ts");
const { applyFilters, EMPTY_FILTERS } = await import("./filters.ts");
const { buildIncidentRows, filterDirectoryRows } = await import("./directory.ts");

const root = dirname(fileURLToPath(import.meta.url));
const incidents = JSON.parse(readFileSync(join(root, "../public/data/incidents.json"), "utf8"));
const jpacFilters = { ...EMPTY_FILTERS };

function paletteIncidentHits(query) {
  return incidents.filter(
    (incident) =>
      commandTokenFilter(paletteIncidentValue(incident), query, paletteIncidentKeywords(incident)) > 0,
  );
}

test("palette matcher rejects scattered-letter queries such as sgrp and zzz", () => {
  assert.equal(paletteIncidentHits("sgrp").length, 0);
  assert.equal(paletteIncidentHits("zzz").length, 0);
  assert.equal(incidents.filter((incident) => incidentMatchesSearch(incident, "sgrp")).length, 0);
  assert.equal(incidents.filter((incident) => incidentMatchesSearch(incident, "zzz")).length, 0);
});

test("multi-word queries match tokens in any order", () => {
  const singaporeRansomware = applyFilters(incidents, { ...jpacFilters, query: "singapore ransomware" });
  const ransomwareSingapore = applyFilters(incidents, { ...jpacFilters, query: "ransomware singapore" });
  assert.ok(singaporeRansomware.length > 0);
  assert.deepEqual(
    singaporeRansomware.map((incident) => incident.id).sort(),
    ransomwareSingapore.map((incident) => incident.id).sort(),
  );
  assert.ok(singaporeRansomware.every((incident) => incident.markets.includes("SG")));

  const indonesiaBank = applyFilters(incidents, { ...jpacFilters, query: "indonesia bank" });
  const bankIndonesia = applyFilters(incidents, { ...jpacFilters, query: "bank indonesia" });
  assert.ok(indonesiaBank.length > 0);
  assert.deepEqual(
    indonesiaBank.map((incident) => incident.id).sort(),
    bankIndonesia.map((incident) => incident.id).sort(),
  );
  assert.ok(indonesiaBank.every((incident) => incident.markets.includes("ID")));

  const breachData = applyFilters(incidents, { ...jpacFilters, query: "breach data" });
  const dataBreach = applyFilters(incidents, { ...jpacFilters, query: "data breach" });
  const titledBreach = applyFilters(incidents, { ...jpacFilters, query: "Data Breach" });
  assert.ok(breachData.length > 0);
  assert.equal(breachData.length, dataBreach.length);
  assert.equal(dataBreach.length, titledBreach.length);
  assert.ok(incidents.some((incident) => (incident.eventTypes ?? []).includes("Data Breach")));
  assert.ok(incidents.some((incident) => (incident.eventTypes ?? []).includes("Ransomware")));
});

test("Singapore matches every SG incident", () => {
  const sgIncidents = incidents.filter((incident) => incident.markets.includes("SG"));
  const matched = applyFilters(incidents, { ...jpacFilters, query: "Singapore" });
  assert.equal(sgIncidents.length, 60);
  assert.ok(sgIncidents.every((incident) => matched.some((row) => row.id === incident.id)));
  assert.ok(paletteIncidentHits("Singapore").length >= sgIncidents.length);
});

test("Cloud / CSPM matches cloud-cspm incidents", () => {
  const classified = incidents.filter((incident) => (incident.controlCategories ?? []).includes("cloud-cspm"));
  const matched = applyFilters(incidents, { ...jpacFilters, query: "Cloud / CSPM" });
  assert.equal(classified.length, 30);
  assert.ok(classified.every((incident) => matched.some((row) => row.id === incident.id)));
  assert.ok(matched.every((incident) => (incident.controlCategories ?? []).includes("cloud-cspm")));
  assert.ok(paletteIncidentHits("Cloud / CSPM").every((incident) => (incident.controlCategories ?? []).includes("cloud-cspm")));
});

test("US matches the market code as a whole token rather than letters inside other words", () => {
  const substringHits = incidents.filter((incident) => {
    const haystack = `${incident.name} ${incident.summary} ${incident.markets.join(" ")}`.toLowerCase();
    return haystack.includes("us");
  });
  const matched = applyFilters(incidents, { ...jpacFilters, query: "US" });
  const usMarket = incidents.filter((incident) => incident.markets.includes("US"));
  assert.ok(substringHits.length > 100);
  assert.equal(usMarket.length, 0);
  assert.equal(matched.length, 0);
  assert.ok(matched.length < substringHits.length);
  const unrelated = incidents.find(
    (incident) => !incident.markets.includes("US") && `${incident.summary} ${incident.name}`.toLowerCase().includes("us"),
  );
  assert.ok(unrelated);
  assert.equal(matched.some((incident) => incident.id === unrelated.id), false);
});

test("IN does not match every incident through the letters inside ordinary words", () => {
  const matched = applyFilters(incidents, { ...jpacFilters, query: "IN" });
  const india = incidents.filter((incident) => incident.markets.includes("IN"));
  assert.ok(india.length > 0);
  assert.ok(matched.length < incidents.length);
  assert.ok(india.every((incident) => matched.some((row) => row.id === incident.id)));
  assert.ok(matched.every((incident) => incident.markets.includes("IN")));
});

test("directory incident search uses multi-word tokens and full country names", () => {
  const rows = buildIncidentRows(incidents);
  const singapore = filterDirectoryRows(rows, "Singapore");
  const sgRows = rows.filter((row) => row.incident.markets.includes("SG"));
  assert.equal(sgRows.length, 60);
  assert.ok(sgRows.every((row) => singapore.some((hit) => hit.id === row.id)));

  const multi = filterDirectoryRows(rows, "singapore ransomware");
  const reversed = filterDirectoryRows(rows, "ransomware singapore");
  assert.ok(multi.length > 0);
  assert.deepEqual(
    multi.map((row) => row.id).sort(),
    reversed.map((row) => row.id).sort(),
  );
});
