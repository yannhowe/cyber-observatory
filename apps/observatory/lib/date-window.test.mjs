import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { clampDateWindow, persistWindowBound } from "./time.ts";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../public/data");

function inWindow(incident, from, to) {
  if (from && incident.occurredAt < from) return false;
  if (to && incident.occurredAt > to) return false;
  return true;
}

test("from later than to clamps from back to to", () => {
  assert.deepEqual(clampDateWindow("2025-06-01", "2025-01-15", "2024-01-03", "2026-12-27", "from"), {
    from: "2025-01-15",
    to: "2025-01-15",
  });
});

test("to earlier than from clamps to up to from", () => {
  assert.deepEqual(clampDateWindow("2025-06-01", "2025-01-15", "2024-01-03", "2026-12-27", "to"), {
    from: "2025-06-01",
    to: "2025-06-01",
  });
});

test("window bounds stay inside the dataset span", () => {
  assert.deepEqual(clampDateWindow("2020-01-01", "2030-01-01", "2024-01-03", "2026-12-27", "both"), {
    from: "2024-01-03",
    to: "2026-12-27",
  });
});

test("dataset min and max persist as empty default bounds", () => {
  assert.equal(persistWindowBound("2024-01-03", "2024-01-03"), "");
  assert.equal(persistWindowBound("2026-12-27", "2026-12-27"), "");
  assert.equal(persistWindowBound("2025-06-01", "2024-01-03"), "2025-06-01");
});

test("from and to together filter exported incidents", () => {
  const incidents = JSON.parse(readFileSync(join(dataDir, "incidents.json"), "utf8"));
  const from = "2025-01-01";
  const to = "2025-06-30";
  const matched = incidents.filter((incident) => inWindow(incident, from, to));
  assert.ok(matched.length > 0);
  assert.ok(matched.length < incidents.length);
  assert.ok(matched.every((incident) => incident.occurredAt >= from && incident.occurredAt <= to));
  const throughOnly = incidents.filter((incident) => inWindow(incident, "", to));
  assert.ok(throughOnly.length > matched.length);
});
