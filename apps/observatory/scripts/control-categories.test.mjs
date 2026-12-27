import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyControlCategories, CONTROL_CATEGORY_IDS } from "./control-categories.mjs";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../public/data");

function read(name) {
  return JSON.parse(readFileSync(join(dataDir, name), "utf8"));
}

test("control categories stay evidenced and leave silent records unclassified", () => {
  const incidents = read("incidents.json");
  assert.equal(incidents.length, 943);
  assert.ok(incidents.every((incident) => Array.isArray(incident.controlCategories)));
  assert.ok(
    incidents.every((incident) =>
      incident.controlCategories.every((id) => CONTROL_CATEGORY_IDS.includes(id)),
    ),
  );

  const unclassified = incidents.filter((incident) => incident.controlCategories.length === 0);
  const classified = incidents.filter((incident) => incident.controlCategories.length > 0);
  assert.ok(classified.length > 0);
  assert.ok(unclassified.length > 0);
  assert.equal(classified.length + unclassified.length, incidents.length);

  const byId = Object.fromEntries(incidents.map((incident) => [incident.id, incident]));
  assert.deepEqual(byId["earth-sciences-nz-2026"].controlCategories, []);
  assert.deepEqual(byId["fmg-2026"].controlCategories, []);
  assert.deepEqual(byId["pcgg-breach-notice-2026"].controlCategories, []);
  assert.ok(byId["coastguard-nz-2026"].controlCategories.includes("third-party"));
  assert.ok(byId["bunnings-2026"].controlCategories.includes("application"));
  assert.equal(byId["bunnings-2026"].controlCategories.includes("third-party"), false);
  assert.ok(byId["manage-my-health-2025"].controlCategories.includes("identity-iam"));
  assert.ok(byId["changi-airport-2026"].controlCategories.includes("cloud-cspm"));
  assert.ok(byId["gmp-recruitment-2026"].controlCategories.includes("endpoint-edr"));
  assert.ok(byId["gmp-recruitment-2026"].controlCategories.includes("network"));
  assert.ok(byId["dcs-card-centre-2026"].controlCategories.includes("application"));
  assert.equal(byId["dcs-card-centre-2026"].controlCategories.includes("identity-iam"), false);
  assert.ok(byId["unc3886-singapore-telcos-2025"].controlCategories.includes("network"));
  assert.ok(byId["kfc-japan-2026"].controlCategories.includes("third-party"));
  assert.ok(byId["kmart-yotpo-2026"].controlCategories.includes("third-party"));
  assert.ok(byId["suntory-2026"].controlCategories.includes("cloud-cspm"));
  assert.equal(byId["suntory-2026"].controlCategories.includes("endpoint-edr"), false);
  assert.ok(byId["ransomlook-goodoc-20261226"].controlCategories.includes("endpoint-edr"));
  assert.ok(
    incidents.some(
      (incident) =>
        incident.eventTypes.some((type) => /exploitation of application server/i.test(type)) &&
        incident.controlCategories.includes("application"),
    ),
  );
});

test("classifier ignores negated or later-control wording", () => {
  assert.deepEqual(
    classifyControlCategories({
      summary: "The organisation confirmed unauthorised access to its data.",
      eventTypes: ["data-breach"],
      citations: [],
      technicalDetails: { affectedSystems: [], initialAccess: "", attackVector: "", malwareFamily: "", ransomwareGroup: "", impactNotes: "" },
    }),
    [],
  );
  assert.deepEqual(
    classifyControlCategories({
      summary: "Files were taken from on-premises servers. Live cloud systems were unaffected.",
      eventTypes: ["data-breach"],
      citations: [],
      technicalDetails: { affectedSystems: [], initialAccess: "", attackVector: "", malwareFamily: "", ransomwareGroup: "", impactNotes: "The notice did not name a malware family or CVE." },
    }),
    [],
  );
  assert.ok(
    classifyControlCategories({
      summary: "A third-party email platform was used to reach the database.",
      eventTypes: ["data-breach"],
      citations: [],
      technicalDetails: { affectedSystems: [], initialAccess: "", attackVector: "", malwareFamily: "", ransomwareGroup: "", impactNotes: "" },
    }).includes("third-party"),
  );
});
