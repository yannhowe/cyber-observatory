"use client";

import { useMemo, useState } from "react";
import type { Incident, Market } from "@/lib/types";
import { countStepColor } from "./count-scale";
import {
  enrichMarketCollection,
  hotspotCollection,
  incidentPointCollection,
  worldCollection,
} from "./geo";
import { hotspotCoreRadiusPx, SVG_HOTSPOT_ZOOM } from "./hotspot-scale";
import { collectionPaths, projectLonLat } from "./svg-project";
import "./spatial.css";

type Props = {
  incidents: Incident[];
  markets: Market[];
  theme: "dark" | "light";
  selectedMarket: string | null;
  onSelectIncident: (id: string) => void;
  onSelectMarket: (code: string) => void;
};

const WIDTH = 960;
const HEIGHT = 560;

export default function SvgThreatMap({
  incidents,
  markets,
  theme,
  selectedMarket,
  onSelectIncident,
  onSelectMarket,
}: Props) {
  const [hover, setHover] = useState("");
  const dark = theme !== "light";
  const world = useMemo(() => collectionPaths(worldCollection, WIDTH, HEIGHT), []);
  const marketShapes = useMemo(
    () => collectionPaths(enrichMarketCollection(incidents, markets), WIDTH, HEIGHT),
    [incidents, markets],
  );
  const hotspots = useMemo(() => hotspotCollection(incidents, markets).features, [incidents, markets]);
  const points = useMemo(() => incidentPointCollection(incidents, markets).features, [incidents, markets]);

  return (
    <div className="spatial-canvas svg-threat-map" data-spatial="map" data-map-engine="svg">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Regional threat map">
        <rect width={WIDTH} height={HEIGHT} fill={dark ? "#0c100e" : "#e8e1d2"} />
        {world.map((item) => (
          <path
            key={`world-${item.key}`}
            d={item.path}
            fill={dark ? "#1b2823" : "#c5d2ca"}
            stroke={dark ? "#2c3c36" : "#8ea097"}
            strokeWidth={0.6}
          />
        ))}
        {marketShapes.map((item) => {
          const code = String(item.feature.properties?.market ?? "");
          const count = Number(item.feature.properties?.incidentCount ?? 0);
          const selected = Boolean(code && code === selectedMarket);
          return (
            <path
              key={`market-${item.key}`}
              d={item.path}
              fill={countStepColor(count, theme)}
              fillOpacity={0.88}
              stroke={selected ? "#e0c07a" : dark ? "#9bb0a6" : "#3f524a"}
              strokeWidth={selected ? 2.2 : 1}
              className="svg-map-market"
              onMouseEnter={() =>
                setHover(`${String(item.feature.properties?.name ?? code)} · ${count} incidents`)
              }
              onMouseLeave={() => setHover("")}
              onClick={() => {
                if (code) onSelectMarket(code);
              }}
            />
          );
        })}
        {hotspots.map((feature, index) => {
          if (feature.geometry?.type !== "Point") return null;
          const [lon, lat] = feature.geometry.coordinates;
          const point = projectLonLat(lon, lat, WIDTH, HEIGHT);
          const code = String(feature.properties?.market ?? "");
          const count = Number(feature.properties?.incidentCount ?? 1);
          return (
            <circle
              key={`hotspot-${code}-${index}`}
              cx={point.x}
              cy={point.y}
              r={hotspotCoreRadiusPx(count, SVG_HOTSPOT_ZOOM)}
              fill={dark ? "#e0b85c" : "#b9842f"}
              stroke={dark ? "#101612" : "#3a2a12"}
              strokeWidth={1.6}
              className="svg-map-hotspot"
              onClick={() => {
                if (code) onSelectMarket(code);
              }}
            />
          );
        })}
        {points.map((feature, index) => {
          if (feature.geometry?.type !== "Point") return null;
          const [lon, lat] = feature.geometry.coordinates;
          const point = projectLonLat(lon, lat, WIDTH, HEIGHT);
          const id = String(feature.properties?.incidentId ?? "");
          return (
            <circle
              key={`incident-${id}-${index}`}
              cx={point.x}
              cy={point.y}
              r={3.4}
              fill="#d06a52"
              stroke="#101612"
              strokeWidth={0.8}
              className="svg-map-incident"
              onClick={() => {
                if (id) onSelectIncident(id);
              }}
            />
          );
        })}
      </svg>
      {hover ? <p className="svg-map-hover">{hover}</p> : null}
    </div>
  );
}
