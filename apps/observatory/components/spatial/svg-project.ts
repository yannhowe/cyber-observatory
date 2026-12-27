import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon, Position } from "geojson";
import { mapBoundsForRegion } from "./geo";

export type ProjectedPoint = { x: number; y: number };

export function unwrapLon(lon: number): number {
  return lon < 0 ? lon + 360 : lon;
}

export function projectLonLat(lon: number, lat: number, width: number, height: number): ProjectedPoint {
  const [[minLon, minLat], [maxLon, maxLat]] = mapBoundsForRegion();
  const spanLon = Math.max(maxLon - minLon, 1);
  const spanLat = Math.max(maxLat - minLat, 1);
  return {
    x: ((unwrapLon(lon) - minLon) / spanLon) * width,
    y: ((maxLat - lat) / spanLat) * height,
  };
}

function ringPath(ring: Position[], width: number, height: number): string {
  if (!ring.length) return "";
  const parts: string[] = [];
  let lastX: number | null = null;
  for (const position of ring) {
    const point = projectLonLat(position[0] ?? 0, position[1] ?? 0, width, height);
    const jumped = lastX != null && Math.abs(point.x - lastX) > width / 2;
    parts.push(`${lastX == null || jumped ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`);
    lastX = point.x;
  }
  return parts.join(" ");
}

function polygonPath(polygon: Polygon, width: number, height: number): string {
  return polygon.coordinates.map((ring) => `${ringPath(ring, width, height)} Z`).join(" ");
}

function geometryPath(geometry: Geometry | null, width: number, height: number): string {
  if (!geometry) return "";
  if (geometry.type === "Polygon") return polygonPath(geometry, width, height);
  if (geometry.type === "MultiPolygon") {
    return (geometry as MultiPolygon).coordinates
      .map((polygon) => polygonPath({ type: "Polygon", coordinates: polygon }, width, height))
      .join(" ");
  }
  return "";
}

export function featurePath(feature: Feature, width: number, height: number): string {
  return geometryPath(feature.geometry, width, height);
}

export function collectionPaths(
  collection: FeatureCollection,
  width: number,
  height: number,
): { key: string; path: string; feature: Feature }[] {
  return collection.features.flatMap((feature, index) => {
    const path = featurePath(feature, width, height);
    if (!path) return [];
    const code = String(feature.properties?.market ?? feature.id ?? index);
    return [{ key: `${code}-${index}`, path, feature }];
  });
}
