/** JPAC regional zoom sits near 3. Larger counts use a square-root scale. */
export const HOTSPOT_COUNT_MAX = 129;
export const HOTSPOT_ZOOM_STOPS = [2, 3.5, 5.5, 7.5] as const;
export const HOTSPOT_MIN_RADIUS = [6.5, 7.5, 9, 11] as const;
export const HOTSPOT_MAX_RADIUS = [16, 18.5, 21, 24] as const;
export const HOTSPOT_HALO_GAP = 4.5;
export const HOTSPOT_HALO_PULSE_MIN = 3;
export const HOTSPOT_HALO_PULSE_MAX = 5.5;
export const HOTSPOT_HIT_RADIUS = [16, 18, 20, 22] as const;
export const SVG_HOTSPOT_ZOOM = 3.5;

const COUNT_SQRT_MAX = Math.sqrt(HOTSPOT_COUNT_MAX);

type PaintExpr = any;

function countT(): PaintExpr {
  return [
    "/",
    ["-", ["sqrt", ["max", 1, ["coalesce", ["get", "incidentCount"], 1]]], 1],
    COUNT_SQRT_MAX - 1,
  ];
}

function radiusAt(min: number, max: number): PaintExpr {
  return ["+", min, ["*", max - min, countT()]];
}

function zoomRadius(mins: readonly number[], maxes: readonly number[], extraPx = 0): PaintExpr {
  const expr: unknown[] = ["interpolate", ["linear"], ["zoom"]];
  for (let i = 0; i < HOTSPOT_ZOOM_STOPS.length; i += 1) {
    const radius = radiusAt(mins[i], maxes[i]);
    expr.push(HOTSPOT_ZOOM_STOPS[i], extraPx ? ["+", extraPx, radius] : radius);
  }
  return expr;
}

export function hotspotCoreRadiusPx(incidentCount: number, zoom: number): number {
  const t = Math.min(1, Math.max(0, (Math.sqrt(Math.max(1, incidentCount)) - 1) / (COUNT_SQRT_MAX - 1)));
  const z = Math.min(HOTSPOT_ZOOM_STOPS[HOTSPOT_ZOOM_STOPS.length - 1], Math.max(HOTSPOT_ZOOM_STOPS[0], zoom));
  let i = 0;
  while (i < HOTSPOT_ZOOM_STOPS.length - 2 && z > HOTSPOT_ZOOM_STOPS[i + 1]) i += 1;
  const z0 = HOTSPOT_ZOOM_STOPS[i];
  const z1 = HOTSPOT_ZOOM_STOPS[i + 1];
  const u = (z - z0) / (z1 - z0);
  const min = HOTSPOT_MIN_RADIUS[i] + (HOTSPOT_MIN_RADIUS[i + 1] - HOTSPOT_MIN_RADIUS[i]) * u;
  const max = HOTSPOT_MAX_RADIUS[i] + (HOTSPOT_MAX_RADIUS[i + 1] - HOTSPOT_MAX_RADIUS[i]) * u;
  return min + (max - min) * t;
}

export function hotspotCoreRadiusExpression(): PaintExpr {
  return zoomRadius(HOTSPOT_MIN_RADIUS, HOTSPOT_MAX_RADIUS);
}

export function hotspotHaloRadiusExpression(extraPx: number): PaintExpr {
  return zoomRadius(HOTSPOT_MIN_RADIUS, HOTSPOT_MAX_RADIUS, extraPx);
}

export function hotspotHitRadiusExpression(): PaintExpr {
  const expr: unknown[] = ["interpolate", ["linear"], ["zoom"]];
  for (let i = 0; i < HOTSPOT_ZOOM_STOPS.length; i += 1) {
    expr.push(HOTSPOT_ZOOM_STOPS[i], HOTSPOT_HIT_RADIUS[i]);
  }
  return expr;
}

export function hotspotHaloPulseGap(wave: number): number {
  const t = Math.min(1, Math.max(0, wave));
  return HOTSPOT_HALO_PULSE_MIN + t * (HOTSPOT_HALO_PULSE_MAX - HOTSPOT_HALO_PULSE_MIN);
}
