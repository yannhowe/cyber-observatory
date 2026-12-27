import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeActor,
  normalizeEventTypes,
  normalizeSector,
  titleCaseLabel,
} from "./taxonomy-normalize.mjs";

test("event types fold case, kebab slugs, and semicolon compounds", () => {
  assert.deepEqual(normalizeEventTypes(["Exploitation Of Application Server"]), [
    "Exploitation of Application Server",
  ]);
  assert.deepEqual(
    normalizeEventTypes(["External Denial Of Service", "External denial of service", "External Denial of Service"]),
    ["External Denial of Service"],
  );
  assert.deepEqual(normalizeEventTypes(["Data Attack;Exploitation of Application Server"]), [
    "Data Attack",
    "Exploitation of Application Server",
  ]);
  assert.deepEqual(normalizeEventTypes(["data-breach", "ransomware", "suspected-breach"]), [
    "Data Breach",
    "Ransomware",
    "Suspected Breach",
  ]);
  assert.deepEqual(normalizeEventTypes(["disruption"]), ["Disruption"]);
  assert.deepEqual(normalizeEventTypes(["Disruptive"]), ["Disruptive"]);
  assert.equal(titleCaseLabel("unauthorised-transfer"), "Unauthorised Transfer");
});

test("sectors fold case-only NAICS duplicates and reviewed lowercase labels", () => {
  assert.equal(normalizeSector("Finance And Insurance"), "Finance and Insurance");
  assert.equal(normalizeSector("Finance and insurance"), "Finance and Insurance");
  assert.equal(normalizeSector("Health Care And Social Assistance"), "Health Care and Social Assistance");
  assert.equal(normalizeSector("construction"), "Construction");
  assert.equal(normalizeSector("professional-services"), "Professional Services");
  assert.equal(normalizeSector("healthcare"), "Healthcare");
});

test("actors fold case and spacing duplicates onto the majority spelling", () => {
  assert.equal(normalizeActor("Bytetobreach"), "ByteToBreach");
  assert.equal(normalizeActor("bytetobreach"), "ByteToBreach");
  assert.equal(normalizeActor("DireWolf"), "Direwolf");
  assert.equal(normalizeActor("NullSec Philippines"), "Nullsec Philippines");
  assert.equal(normalizeActor("Settra"), "SETTRA");
  assert.equal(normalizeActor("BrainCipher"), "Brain Cipher");
  assert.equal(normalizeActor("HappyGoLuckyPH"), "Happy Go Lucky PH");
  assert.equal(normalizeActor("UNC3886"), "UNC3886");
  assert.equal(
    normalizeActor("Anonymous Philippines, NullSec Philippines, The Nexus Squad"),
    "Anonymous Philippines, Nullsec Philippines, The Nexus Squad",
  );
});
