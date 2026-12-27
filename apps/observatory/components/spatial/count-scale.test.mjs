import test from "node:test";
import assert from "node:assert/strict";
import { COUNT_STEPS, countFillExpression, countStepFor } from "./count-scale.ts";

test("incident counts use the requested stepped breaks", () => {
  assert.deepEqual(
    COUNT_STEPS.map((step) => step.label),
    ["0", "1–9", "10–39", "40–99", "100+"],
  );
  assert.equal(countStepFor(0).label, "0");
  assert.equal(countStepFor(1).label, "1–9");
  assert.equal(countStepFor(9).label, "1–9");
  assert.equal(countStepFor(10).label, "10–39");
  assert.equal(countStepFor(39).label, "10–39");
  assert.equal(countStepFor(40).label, "40–99");
  assert.equal(countStepFor(99).label, "40–99");
  assert.equal(countStepFor(100).label, "100+");
  assert.equal(countStepFor(129).label, "100+");
});

test("choropleth expression steps at 1, 10, 40 and 100", () => {
  const expr = countFillExpression("dark");
  assert.equal(expr[0], "step");
  assert.deepEqual(expr.slice(3).filter((_, index) => index % 2 === 0), [1, 10, 40, 100]);
});
