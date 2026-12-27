import test from "node:test";
import assert from "node:assert/strict";
import {
  HOTSPOT_HALO_PULSE_MAX,
  HOTSPOT_HALO_PULSE_MIN,
  HOTSPOT_HIT_RADIUS,
  hotspotCoreRadiusPx,
  hotspotHaloPulseGap,
  hotspotHaloRadiusExpression,
} from "./hotspot-scale.ts";

test("JPAC regional hotspot radii stay between about 4px and 15px", () => {
  const zoom = 3.5;
  const small = hotspotCoreRadiusPx(1, zoom);
  const malaysia = hotspotCoreRadiusPx(14, zoom);
  const japan = hotspotCoreRadiusPx(129, zoom);
  assert.ok(small >= 3.5 && small <= 4.5, `small radius ${small}`);
  assert.ok(japan >= 14 && japan <= 15.5, `japan radius ${japan}`);
  assert.ok(malaysia > small && malaysia < japan);
  assert.ok(japan - malaysia > 2);
});

test("hotspot radii grow gently as zoom increases", () => {
  const regional = hotspotCoreRadiusPx(60, 3.5);
  const closer = hotspotCoreRadiusPx(60, 7);
  assert.ok(closer > regional);
  assert.ok(closer - regional < 6);
});

test("halo pulse stays 3px to 5px beyond the core", () => {
  assert.equal(hotspotHaloPulseGap(0), HOTSPOT_HALO_PULSE_MIN);
  assert.equal(hotspotHaloPulseGap(1), HOTSPOT_HALO_PULSE_MAX);
  assert.ok(HOTSPOT_HIT_RADIUS[1] >= 18);
});

test("halo radius keeps zoom as a top-level interpolate input", () => {
  const expr = hotspotHaloRadiusExpression(4);
  assert.equal(expr[0], "interpolate");
  assert.deepEqual(expr[2], ["zoom"]);
});
