import test from "node:test";
import assert from "node:assert/strict";
import {
  HOTSPOT_HALO_PULSE_MAX,
  HOTSPOT_HALO_PULSE_MIN,
  HOTSPOT_HIT_RADIUS,
  HOTSPOT_MAX_RADIUS,
  HOTSPOT_MIN_RADIUS,
  hotspotCoreRadiusPx,
  hotspotHaloPulseGap,
  hotspotHaloRadiusExpression,
} from "./hotspot-scale.ts";

test("JPAC regional hotspot radii stay clearly sized and grow with incident count", () => {
  const zoom = 3.5;
  const small = hotspotCoreRadiusPx(1, zoom);
  const malaysia = hotspotCoreRadiusPx(14, zoom);
  const indonesia = hotspotCoreRadiusPx(20, zoom);
  const singapore = hotspotCoreRadiusPx(60, zoom);
  const japan = hotspotCoreRadiusPx(129, zoom);
  assert.ok(small >= 7 && small <= 8.2, `small radius ${small}`);
  assert.ok(japan >= 17.5 && japan <= 19.2, `japan radius ${japan}`);
  assert.ok(malaysia > small);
  assert.ok(indonesia > malaysia);
  assert.ok(singapore > indonesia);
  assert.ok(japan > singapore);
  assert.ok(singapore - malaysia > 2.5, "Singapore and Malaysia stay distinguishable");
  assert.ok(singapore < 16, "Singapore stays compact enough for the JPAC cluster");
  assert.equal(HOTSPOT_MIN_RADIUS[1], 7.5);
  assert.equal(HOTSPOT_MAX_RADIUS[1], 18.5);
});

test("hotspot radii grow gently as zoom increases", () => {
  const regional = hotspotCoreRadiusPx(60, 3.5);
  const closer = hotspotCoreRadiusPx(60, 7);
  assert.ok(closer > regional);
  assert.ok(closer - regional < 6);
});

test("halo pulse stays 3px to 5.5px beyond the core", () => {
  assert.equal(hotspotHaloPulseGap(0), HOTSPOT_HALO_PULSE_MIN);
  assert.equal(hotspotHaloPulseGap(1), HOTSPOT_HALO_PULSE_MAX);
  assert.ok(HOTSPOT_HIT_RADIUS[1] >= 22);
});

test("halo radius keeps zoom as a top-level interpolate input", () => {
  const expr = hotspotHaloRadiusExpression(4);
  assert.equal(expr[0], "interpolate");
  assert.deepEqual(expr[2], ["zoom"]);
});
