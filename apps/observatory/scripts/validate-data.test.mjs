import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  isAffectedIndividuals,
  isHttpUrl,
  isIncidentDate,
  isIncidentSlug,
  validateIncidents,
  validateIncidentsFile,
  validateMarkets,
  validateSources,
} from "./validate-data.mjs";

const incidentsPath = join(dirname(fileURLToPath(import.meta.url)), "../public/data/incidents.json");
const sourcesPath = join(dirname(fileURLToPath(import.meta.url)), "../public/data/sources.json");

function incident(overrides = {}) {
  return {
    id: "example-org-2026",
    incidentCode: "INC-2026-0001",
    occurredAt: "2026-12-17",
    sources: [
      {
        title: "Example",
        url: "https://example.org/incident",
        publisher: "Example",
        reportCode: "RPT-2026-0001",
      },
    ],
    citations: [{ url: "https://example.org/incident" }],
    ...overrides,
  };
}

test("exported observatory incidents pass the lightweight validator", () => {
  assert.deepEqual(validateIncidentsFile(incidentsPath), []);
});

test("accepts incident slugs, calendar dates, and http(s) URLs", () => {
  assert.equal(isIncidentSlug("fmg-2026"), true);
  assert.equal(isIncidentSlug("umd-updoc-2026-08-07-p4N8sK2v"), true);
  assert.equal(isIncidentSlug("umd-staff-member-of-the-south-korean-president-yoon--2024-02-14-769a426e"), true);
  assert.equal(isIncidentDate("2026-12-17"), true);
  assert.equal(isHttpUrl("https://example.org/a"), true);
  assert.deepEqual(validateIncidents([incident()]), []);
});

test("rejects invalid slugs, dates, and URLs", () => {
  assert.equal(isIncidentSlug("FMG 2026"), false);
  assert.equal(isIncidentDate("2026-02-31"), false);
  assert.equal(isIncidentDate("17-12-2026"), false);
  assert.equal(isHttpUrl("example.org/incident"), false);
  assert.equal(isHttpUrl("javascript:alert(1)"), false);

  const errors = validateIncidents([
    incident({
      id: "Bad Slug",
      occurredAt: "2026-13-01",
      sources: [{ url: "not-a-url" }],
    }),
  ]);
  assert.ok(errors.some((error) => error.includes("invalid slug")));
  assert.ok(errors.some((error) => error.includes("invalid date")));
  assert.ok(errors.some((error) => error.includes("invalid source URL")));
});

test("rejects duplicate incident slugs and duplicate source URLs on one incident", () => {
  const errors = validateIncidents([
    incident(),
    incident({ id: "example-org-2026", occurredAt: "2026-12-18" }),
    incident({
      id: "other-org-2026",
      incidentCode: "INC-2026-0002",
      sources: [
        { url: "https://example.org/shared", reportCode: "RPT-2026-0002" },
        { url: "https://example.org/shared", reportCode: "RPT-2026-0002" },
      ],
    }),
  ]);
  assert.ok(errors.some((error) => error.includes("duplicate slug")));
  assert.ok(errors.some((error) => error.includes("duplicate source URL")));
});

test("allows repeated citation URLs when several evidence locators share one report", () => {
  assert.deepEqual(
    validateIncidents([
      incident({
        citations: [
          { url: "https://example.org/incident" },
          { url: "https://example.org/incident" },
        ],
      }),
    ]),
    [],
  );
});

test("requires public incident and report codes", () => {
  assert.deepEqual(
    validateIncidents([
      incident({
        incidentCode: "INC-2026-0203",
        sources: [
          {
            title: "Example",
            url: "https://example.org/incident",
            publisher: "Example",
            reportCode: "RPT-2026-0175",
          },
        ],
      }),
    ]),
    [],
  );
  const missing = validateIncidents([
    incident({
      incidentCode: "",
      sources: [{ title: "Example", url: "https://example.org/incident", publisher: "Example" }],
    }),
  ]);
  assert.ok(missing.some((error) => error.includes("invalid incidentCode")));
  assert.ok(missing.some((error) => error.includes("invalid reportCode")));
});

test("affectedIndividuals accepts omitted, null, and positive integers", () => {
  assert.equal(isAffectedIndividuals(undefined), true);
  assert.equal(isAffectedIndividuals(null), true);
  assert.equal(isAffectedIndividuals(1), true);
  assert.equal(isAffectedIndividuals(22076), true);
});

test("affectedIndividuals rejects zero, negatives, fractions, and strings", () => {
  assert.equal(isAffectedIndividuals(0), false);
  assert.equal(isAffectedIndividuals(-4), false);
  assert.equal(isAffectedIndividuals(1.5), false);
  assert.equal(isAffectedIndividuals("22076"), false);
});

test("rejects event-type casing duplicates, kebab slugs, unsplit semicolons, whitespace, and repeated tags", () => {
  const casing = validateIncidents([
    incident({ eventTypes: ["External Denial of Service"] }),
    incident({
      id: "other-org-2026",
      incidentCode: "INC-2026-0002",
      eventTypes: ["External Denial Of Service"],
    }),
  ]);
  assert.match(casing.join("\n"), /case-insensitive or punctuation duplicate/);

  const kebab = validateIncidents([incident({ eventTypes: ["data-breach"] })]);
  assert.match(kebab.join("\n"), /kebab-case or lowercase slug/);

  const compound = validateIncidents([
    incident({ eventTypes: ["Data Attack;Exploitation of Application Server"] }),
  ]);
  assert.match(compound.join("\n"), /unsplit semicolon/);

  const whitespace = validateIncidents([incident({ eventTypes: [" Data Attack"] })]);
  assert.match(whitespace.join("\n"), /leading or trailing whitespace/);

  const repeated = validateIncidents([incident({ eventTypes: ["Data Attack", "Data Attack"] })]);
  assert.match(repeated.join("\n"), /duplicate eventTypes tag/);

  assert.deepEqual(
    validateIncidents([
      incident({
        eventTypes: ["Disruptive", "External Denial of Service"],
        sectors: ["Finance and Insurance"],
        actors: ["ByteToBreach"],
        markets: ["ID"],
        controlCategories: ["network"],
      }),
    ]),
    [],
  );
});

test("rejects non-JPAC markets on published incidents and markets.json", () => {
  const errors = validateIncidents([
    incident({
      markets: ["US"],
    }),
  ]);
  assert.match(errors.join("\n"), /non-JPAC market "US"/);
  assert.match(validateMarkets([{ code: "US" }]).join("\n"), /non-JPAC market "US"/);
});

test("exported crawl sources pass the lightweight validator", () => {
  const sources = JSON.parse(readFileSync(sourcesPath, "utf8"));
  assert.deepEqual(validateSources(sources), []);
  assert.ok(sources.length >= 51);
});

test("validateSources rejects missing fields, bad URLs, and omitted required catalogs", () => {
  const valid = {
    id: "singcert",
    name: "SingCERT",
    market: "SG",
    category: "CERT",
    status: "active",
    url: "https://www.csa.gov.sg/alerts-and-advisories/",
  };
  const umd = {
    id: "umd-cissm-cyber-events-database",
    name: "UMD CISSM Cyber Events Database",
    market: "Global",
    category: "Dataset",
    status: "active",
    url: "https://gotech.umd.edu/sites/default/files/2026-12/Cyber%20Events%20Database%20-%202014-November2026.xlsx",
  };
  const ransomlook = {
    id: "ransomlook",
    name: "RansomLook",
    market: "SG",
    category: "Aggregator",
    status: "active",
    url: "https://www.ransomlook.io/",
  };
  assert.deepEqual(validateSources([valid, umd, ransomlook]), []);
  assert.match(validateSources([{ ...valid, url: "not-a-url" }, umd, ransomlook]).join("\n"), /invalid source URL/);
  assert.match(validateSources([{ ...valid, status: "healthy" }, umd, ransomlook]).join("\n"), /invalid status/);
  assert.match(validateSources([valid, ransomlook]).join("\n"), /UMD CISSM/);
  assert.match(validateSources([valid, umd]).join("\n"), /RansomLook/);
});

test("validate-data requires affectedIndividuals to be null, omitted, or a positive integer", () => {
  assert.deepEqual(validateIncidents([incident({ affectedIndividuals: 22076 })]), []);
  assert.deepEqual(validateIncidents([incident({ affectedIndividuals: null })]), []);
  assert.deepEqual(validateIncidents([incident()]), []);
  assert.match(
    validateIncidents([incident({ affectedIndividuals: 0 })]).join("\n"),
    /affectedIndividuals must be null, omitted, or a positive integer/,
  );
});
