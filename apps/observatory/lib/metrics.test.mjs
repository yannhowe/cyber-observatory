import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../public/data");

function organisationKey(org) {
  const id = String(org.id || "")
    .trim()
    .toLowerCase();
  if (id) return `id:${id}`;
  const name = String(org.name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  return name ? `name:${name}` : "";
}

test("unique victim organisations count distinct normalised organisation ids", () => {
  const incidents = JSON.parse(readFileSync(join(dataDir, "incidents.json"), "utf8"));
  const keys = new Set();
  for (const incident of incidents) {
    for (const org of incident.organisations ?? []) {
      const key = organisationKey(org);
      if (key) keys.add(key);
    }
  }
  assert.ok(keys.size > 0);
  assert.ok(keys.size <= incidents.length);
});

test("reported affected individuals sums only explicit positive counts", () => {
  const incidents = JSON.parse(readFileSync(join(dataDir, "incidents.json"), "utf8"));
  let sum = 0;
  let reported = 0;
  for (const incident of incidents) {
    if (incident.affectedIndividuals == null) continue;
    assert.equal(Number.isInteger(incident.affectedIndividuals), true);
    assert.ok(incident.affectedIndividuals > 0);
    sum += incident.affectedIndividuals;
    reported += 1;
  }
  assert.ok(reported > 0);
  assert.ok(sum >= reported);
  assert.ok(reported < incidents.length);
});
