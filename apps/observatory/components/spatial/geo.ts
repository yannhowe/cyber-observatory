import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from "geojson";
import type { Incident, Market } from "@/lib/types";
import marketsGeo from "./geo/markets-50m.json";
import worldGeo from "./geo/world-110m.json";
import { present } from "./text";

export type ResolvedPoint = {
  incidentId: string;
  market: string;
  lat: number;
  lon: number;
  derived: boolean;
};

export type GlobePoint = ResolvedPoint & {
  name: string;
  severity: string;
  sector: string;
};

export type GlobeArc = {
  incidentId: string;
  name: string;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
};

export type MarketHotspot = {
  code: string;
  name: string;
  lat: number;
  lon: number;
  incidentCount: number;
  dominantSeverity: string;
  dominantSector: string;
};

export const marketsCollection = marketsGeo as FeatureCollection;
export const worldCollection = worldGeo as FeatureCollection;

export const REGION_BOUNDS: [[number, number], [number, number]] = [
  [90, -53],
  [182, 50],
];

export const JPAC_BOUNDS: [[number, number], [number, number]] = [
  [66, -50],
  [186, 54],
];

export const GLOBAL_BOUNDS: [[number, number], [number, number]] = [
  [-168, -56],
  [192, 74],
];

export function mapBoundsForRegion(region: "jpac" | "global"): [[number, number], [number, number]] {
  return region === "global" ? GLOBAL_BOUNDS : JPAC_BOUNDS;
}

export function globeHomeForRegion(region: "jpac" | "global") {
  return region === "global"
    ? { lat: 18, lng: 12, altitude: 2.35 }
    : { lat: 6, lng: 122, altitude: 1.72 };
}

function ringCentroid(ring: Position[]): { lon: number; lat: number; area: number } | null {
  let area = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    x += (x0 + x1) * cross;
    y += (y0 + y1) * cross;
  }
  if (!area) return null;
  area *= 0.5;
  return { lon: x / (6 * area), lat: y / (6 * area), area };
}

function geometryCentroid(geometry: Polygon | MultiPolygon): { lat: number; lon: number } | null {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  let lon = 0;
  let lat = 0;
  let area = 0;
  for (const polygon of polygons) {
    const outer = polygon[0];
    if (!outer) continue;
    const piece = ringCentroid(outer);
    if (!piece) continue;
    lon += piece.lon * piece.area;
    lat += piece.lat * piece.area;
    area += piece.area;
  }
  if (!area) return null;
  return { lon: lon / area, lat: lat / area };
}

const FALLBACK_CENTROIDS: Record<string, { lat: number; lon: number }> = Object.fromEntries(
  marketsCollection.features.flatMap((feature) => {
    const code = String(feature.properties?.market ?? "");
    const geometry = feature.geometry;
    if (!code || (geometry.type !== "Polygon" && geometry.type !== "MultiPolygon")) return [];
    const centroid = geometryCentroid(geometry);
    return centroid ? [[code, centroid]] : [];
  }),
);

export function marketLookup(markets: Market[]): Map<string, Market> {
  return new Map(markets.map((market) => [market.code, market]));
}

export function marketPosition(code: string, markets: Market[]): { lat: number; lon: number } | null {
  const record = markets.find((market) => market.code === code);
  if (record && Number.isFinite(record.lat) && Number.isFinite(record.lon)) {
    return { lat: record.lat, lon: record.lon };
  }
  return FALLBACK_CENTROIDS[code] ?? null;
}

function hashId(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function jitter(id: string, lat: number, lon: number): { lat: number; lon: number } {
  const hash = hashId(id);
  return {
    lat: lat + ((hash % 100) - 50) / 420,
    lon: lon + ((((hash / 100) | 0) % 100) - 50) / 420,
  };
}

export function resolveIncidentPoints(incident: Incident, markets: Market[]): ResolvedPoint[] {
  const allowed = new Set(markets.map((market) => market.code));
  const fromGeo = (incident.geo ?? [])
    .filter((entry) => entry.lat != null && entry.lon != null && Number.isFinite(entry.lat) && Number.isFinite(entry.lon))
    .filter((entry) => !allowed.size || allowed.has(entry.market))
    .map((entry) => {
      const placed = jitter(`${incident.id}:${entry.market}`, entry.lat as number, entry.lon as number);
      return {
        incidentId: incident.id,
        market: present(entry.market),
        lat: placed.lat,
        lon: placed.lon,
        derived: true,
      };
    });
  if (fromGeo.length) return fromGeo;

  return (incident.markets ?? []).filter((market) => !allowed.size || allowed.has(market)).flatMap((market) => {
    const position = marketPosition(market, markets);
    if (!position) return [];
    const placed = jitter(`${incident.id}:${market}`, position.lat, position.lon);
    return [
      {
        incidentId: incident.id,
        market,
        lat: placed.lat,
        lon: placed.lon,
        derived: true,
      },
    ];
  });
}

export function globePoints(incidents: Incident[], markets: Market[]): GlobePoint[] {
  return incidents.flatMap((incident) =>
    resolveIncidentPoints(incident, markets).map((point) => ({
      ...point,
      name: incident.name,
      severity: present(incident.severity),
      sector: present(incident.sectors?.[0]),
    })),
  );
}

export type GlobeRing = {
  lat: number;
  lng: number;
  kind: "hotspot" | "recent";
};

export function recentIncidentRings(
  incidents: Incident[],
  markets: Market[],
  timeMs: number,
  windowDays = 60,
  cap = 18,
): GlobeRing[] {
  const asOf = timeMs || Date.parse(`${incidents.map((incident) => incident.occurredAt).filter(Boolean).sort().at(-1) ?? ""}T00:00:00Z`);
  if (!asOf) return [];
  const cutoff = asOf - windowDays * 86_400_000;
  const recent = incidents
    .filter((incident) => {
      const stamp = Date.parse(`${incident.occurredAt}T00:00:00Z`);
      return Number.isFinite(stamp) && stamp >= cutoff && stamp <= asOf;
    })
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || a.id.localeCompare(b.id))
    .slice(0, cap);
  return globePoints(recent, markets).map((point) => ({
    lat: point.lat,
    lng: point.lon,
    kind: "recent" as const,
  }));
}

export function globeArcs(incidents: Incident[], markets: Market[]): GlobeArc[] {
  const arcs: GlobeArc[] = [];
  for (const incident of incidents) {
    const unique = new Map<string, ResolvedPoint>();
    for (const point of resolveIncidentPoints(incident, markets)) {
      const key = point.market || `${point.lat.toFixed(3)},${point.lon.toFixed(3)}`;
      if (!unique.has(key)) unique.set(key, point);
    }
    const ordered = [...unique.values()];
    if (ordered.length < 2) continue;
    for (let i = 0; i < ordered.length - 1; i += 1) {
      arcs.push({
        incidentId: incident.id,
        name: incident.name,
        startLat: ordered[i].lat,
        startLng: ordered[i].lon,
        endLat: ordered[i + 1].lat,
        endLng: ordered[i + 1].lon,
      });
    }
  }
  return arcs;
}

function dominant(values: string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = present(value);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "";
}

export function marketHotspots(incidents: Incident[], markets: Market[]): MarketHotspot[] {
  return markets.map((market) => {
    const related = incidents.filter((incident) => incident.markets.includes(market.code));
    const position = marketPosition(market.code, markets) ?? { lat: market.lat, lon: market.lon };
    return {
      code: market.code,
      name: market.name,
      lat: position.lat,
      lon: position.lon,
      incidentCount: related.length,
      dominantSeverity: dominant(related.map((incident) => incident.severity)),
      dominantSector: dominant(related.flatMap((incident) => incident.sectors)),
    };
  });
}

export function enrichMarketCollection(
  incidents: Incident[],
  markets: Market[],
  overlay: "activity" | "severity" | "sector",
): FeatureCollection {
  const hotspots = marketHotspots(incidents, markets);
  const byCode = new Map(hotspots.map((spot) => [spot.code, spot]));
  const allowed = new Set(markets.map((market) => market.code));
  return {
    type: "FeatureCollection",
    features: marketsCollection.features
      .filter((feature) => {
        const code = String(feature.properties?.market ?? "");
        return !allowed.size || allowed.has(code);
      })
      .map((feature) => {
        const code = String(feature.properties?.market ?? "");
        const spot = byCode.get(code);
        return {
          ...feature,
          properties: {
            ...feature.properties,
            incidentCount: spot?.incidentCount ?? 0,
            dominantSeverity: spot?.dominantSeverity ?? "",
            dominantSector: spot?.dominantSector ?? "",
            overlay,
          },
        } satisfies Feature;
      }),
  };
}

export function hotspotCollection(incidents: Incident[], markets: Market[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: marketHotspots(incidents, markets)
      .filter((spot) => spot.incidentCount > 0)
      .map((spot) => ({
        type: "Feature" as const,
        properties: {
          market: spot.code,
          name: spot.name,
          incidentCount: spot.incidentCount,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [spot.lon, spot.lat],
        },
      })),
  };
}

export function incidentPointCollection(incidents: Incident[], markets: Market[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: incidents.flatMap((incident) =>
      resolveIncidentPoints(incident, markets).map((point, index) => ({
        type: "Feature" as const,
        id: `${incident.id}:${point.market || index}`,
        properties: {
          incidentId: incident.id,
          name: incident.name,
          market: point.market,
          severity: present(incident.severity),
          sector: present(incident.sectors?.[0]),
          derived: point.derived,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [point.lon, point.lat],
        },
      })),
    ),
  };
}
