"use client";

import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
  type MapLayerMouseEvent,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Incident, Market } from "@/lib/types";
import { withBasePath } from "@/lib/base-path";
import { ensurePortalRoot, watchAnchor } from "./persist-stage";
import {
  mapBoundsForRegion,
  enrichMarketCollection,
  hotspotCollection,
  incidentPointCollection,
  marketPosition,
  worldCollection,
} from "./geo";
import { countFillExpression } from "./count-scale";
import {
  HOTSPOT_HALO_GAP,
  hotspotCoreRadiusExpression,
  hotspotHaloPulseGap,
  hotspotHaloRadiusExpression,
  hotspotHitRadiusExpression,
} from "./hotspot-scale";
import { escapeHtml, joinPresent, present } from "./text";
import { probeWebGLContext } from "@/lib/webgl";
import SvgThreatMap from "./SvgThreatMap";
import "./spatial.css";

let persistedMap: MapLibreMap | null = null;
let persistedMapTheme: "dark" | "light" | null = null;
let persistedMapMotion: boolean | null = null;
let persistedMapReady = false;

type Props = {
  incidents: Incident[];
  markets: Market[];
  theme: "dark" | "light";
  reducedMotion: boolean;
  selectedMarket: string | null;
  focusNonce: number;
  onSelectIncident: (id: string) => void;
  onSelectMarket: (code: string) => void;
};

function syncMapSources(map: MapLibreMap, incidents: Incident[], markets: Market[]) {
  (map.getSource("markets") as GeoJSONSource | undefined)?.setData(enrichMarketCollection(incidents, markets));
  (map.getSource("incidents") as GeoJSONSource | undefined)?.setData(incidentPointCollection(incidents, markets));
  (map.getSource("hotspots") as GeoJSONSource | undefined)?.setData(hotspotCollection(incidents, markets));
}

function blankStyle(theme: "dark" | "light") {
  return {
    version: 8 as const,
    sources: {},
    layers: [
      {
        id: "background",
        type: "background" as const,
        paint: { "background-color": theme === "light" ? "#e8e1d2" : "#0c100e" },
      },
    ],
  };
}

function applyHaloPulse(map: MapLibreMap, time: number) {
  if (!map.getLayer("hotspot-rings")) return;
  const wave = (Math.sin(time / 420) + 1) / 2;
  map.setPaintProperty("hotspot-rings", "circle-radius", hotspotHaloRadiusExpression(hotspotHaloPulseGap(wave)) as never);
  map.setPaintProperty("hotspot-rings", "circle-opacity", 0.05 + wave * 0.07);
}

export default function MapCanvas({
  incidents,
  markets,
  theme,
  reducedMotion,
  selectedMarket,
  focusNonce,
  onSelectIncident,
  onSelectMarket,
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const incidentsRef = useRef(incidents);
  const marketsRef = useRef(markets);
  const selectIncidentRef = useRef(onSelectIncident);
  const selectMarketRef = useRef(onSelectMarket);
  const [styleReady, setStyleReady] = useState(false);
  const [engine, setEngine] = useState<"pending" | "maplibre" | "svg">("pending");

  incidentsRef.current = incidents;
  marketsRef.current = markets;
  selectIncidentRef.current = onSelectIncident;
  selectMarketRef.current = onSelectMarket;

  useEffect(() => {
    setEngine(probeWebGLContext() ? "maplibre" : "svg");
  }, []);

  useEffect(() => {
    if (engine !== "maplibre") return;
    const host = hostRef.current;
    if (!host) return;
    setWorkerUrl(withBasePath("/maplibre/maplibre-gl-worker.mjs"));
    const portal = ensurePortalRoot("spatial-map-portal");
    const stopWatch = watchAnchor(portal, () => hostRef.current);
    if (persistedMap && persistedMapTheme === theme && persistedMapMotion === reducedMotion) {
      mapRef.current = persistedMap;
      persistedMap.resize();
      if (persistedMapReady) setStyleReady(true);
      const observer = new ResizeObserver(() => persistedMap?.resize());
      observer.observe(host);
      let frame = 0;
      if (!reducedMotion) {
        const pulse = (time: number) => {
          if (persistedMap) applyHaloPulse(persistedMap, time);
          frame = window.requestAnimationFrame(pulse);
        };
        frame = window.requestAnimationFrame(pulse);
      }
      return () => {
        observer.disconnect();
        stopWatch();
        if (frame) window.cancelAnimationFrame(frame);
        portal.style.visibility = "hidden";
        mapRef.current = persistedMap;
      };
    }
    if (persistedMap) {
      persistedMap.remove();
      persistedMap = null;
      persistedMapReady = false;
    }
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: portal,
        style: blankStyle(theme),
        bounds: mapBoundsForRegion(),
        fitBoundsOptions: { padding: { top: 36, bottom: 64, left: 28, right: 40 } },
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      stopWatch();
      setEngine("svg");
      return;
    }
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    popupRef.current = new Popup({ closeButton: false, closeOnClick: false, offset: 10 });
    mapRef.current = map;
    persistedMap = map;
    persistedMapTheme = theme;
    persistedMapMotion = reducedMotion;

    map.on("load", () => {
      persistedMapReady = true;
      setStyleReady(true);
      const currentIncidents = incidentsRef.current;
      const currentMarkets = marketsRef.current;
      map.addSource("world", { type: "geojson", data: worldCollection });
      map.addSource("markets", {
        type: "geojson",
        data: enrichMarketCollection(currentIncidents, currentMarkets),
      });
      map.addSource("incidents", {
        type: "geojson",
        data: incidentPointCollection(currentIncidents, currentMarkets),
        cluster: true,
        clusterRadius: 46,
        clusterMaxZoom: 7,
      });
      map.addSource("hotspots", { type: "geojson", data: hotspotCollection(currentIncidents, currentMarkets) });
      syncMapSources(map, currentIncidents, currentMarkets);
      map.addLayer({
        id: "world-fill",
        type: "fill",
        source: "world",
        paint: { "fill-color": theme === "light" ? "#c5d2ca" : "#1b2823", "fill-opacity": 0.9 },
      });
      map.addLayer({
        id: "world-line",
        type: "line",
        source: "world",
        paint: { "line-color": theme === "light" ? "#8ea097" : "#2c3c36", "line-width": 0.6 },
      });
      map.addLayer({
        id: "market-fill",
        type: "fill",
        source: "markets",
        paint: {
          "fill-color": countFillExpression(theme) as never,
          "fill-opacity": 0.88,
        },
      });
      map.addLayer({
        id: "market-line",
        type: "line",
        source: "markets",
        paint: {
          "line-color": ["case", ["==", ["get", "market"], selectedMarket ?? ""], "#e0c07a", theme === "light" ? "#3f524a" : "#9bb0a6"],
          "line-width": ["case", ["==", ["get", "market"], selectedMarket ?? ""], 2.2, 1],
        },
      });
      map.addLayer({
        id: "hotspot-rings",
        type: "circle",
        source: "hotspots",
        paint: {
          "circle-color": "#c6a15b",
          "circle-opacity": 0.12,
          "circle-radius": hotspotHaloRadiusExpression(HOTSPOT_HALO_GAP) as never,
          "circle-stroke-width": 1.6,
          "circle-stroke-color": theme === "light" ? "#8a6230" : "#f0d59a",
          "circle-stroke-opacity": 0.95,
        },
      });
      map.addLayer({
        id: "hotspot-core",
        type: "circle",
        source: "hotspots",
        paint: {
          "circle-color": theme === "light" ? "#b9842f" : "#e0b85c",
          "circle-opacity": 0.94,
          "circle-radius": hotspotCoreRadiusExpression() as never,
          "circle-stroke-width": 1.6,
          "circle-stroke-color": theme === "light" ? "#3a2a12" : "#101612",
        },
      });
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "incidents",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#c9844a",
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, ["step", ["get", "point_count"], 5, 8, 6.5, 20, 8], 6, ["step", ["get", "point_count"], 7, 8, 9, 20, 11]],
          "circle-stroke-width": 1,
          "circle-stroke-color": "#1b2420",
        },
      });
      map.addLayer({
        id: "incident-points",
        type: "circle",
        source: "incidents",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": [
            "match",
            ["downcase", ["coalesce", ["get", "severity"], ""]],
            "critical",
            "#d06a52",
            "high",
            "#d0893b",
            "medium",
            "#c4a15a",
            "low",
            "#6f9a82",
            "#c6a15b",
          ],
          "circle-radius": 6,
          "circle-stroke-width": 1,
          "circle-stroke-color": "#101612",
        },
      });
      map.addLayer({
        id: "hotspot-hit",
        type: "circle",
        source: "hotspots",
        paint: {
          "circle-radius": hotspotHitRadiusExpression() as never,
          "circle-opacity": 0,
          "circle-stroke-width": 0,
        },
      });
    });

    const showPopup = (event: MapLayerMouseEvent, html: string) => {
      popupRef.current?.setLngLat(event.lngLat).setHTML(html).addTo(map);
      map.getCanvas().style.cursor = "pointer";
    };
    const hidePopup = () => {
      popupRef.current?.remove();
      map.getCanvas().style.cursor = "";
    };
    const selectHotspot = (event: MapLayerMouseEvent) => {
      const code = String(event.features?.[0]?.properties?.market ?? "");
      if (code) selectMarketRef.current(code);
    };

    map.on("mousemove", "market-fill", (event) => {
      const feature = event.features?.[0];
      if (!feature) return;
      const code = String(feature.properties?.market ?? "");
      const name = escapeHtml(String(feature.properties?.name ?? code));
      showPopup(event, `<strong>${name}</strong><div>${Number(feature.properties?.incidentCount ?? 0)} incidents</div>`);
    });
    map.on("mouseleave", "market-fill", hidePopup);
    map.on("mousemove", "incident-points", (event) => {
      const feature = event.features?.[0];
      if (!feature) return;
      const incident = incidentsRef.current.find((row) => row.id === feature.properties?.incidentId);
      const marketCode = String(feature.properties?.market ?? "");
      const marketName = marketsRef.current.find((market) => market.code === marketCode)?.name ?? marketCode;
      showPopup(
        event,
        [
          `<strong>${escapeHtml(present(String(feature.properties?.name ?? "")) || String(feature.properties?.incidentId ?? ""))}</strong>`,
          marketName ? `<div>${escapeHtml(marketName)}</div>` : "",
          present(String(feature.properties?.severity ?? "")) ? `<div>Severity: ${escapeHtml(String(feature.properties?.severity))}</div>` : "",
          present(String(feature.properties?.sector ?? "")) ? `<div>Sector: ${escapeHtml(String(feature.properties?.sector))}</div>` : "",
          incident && joinPresent(incident.eventTypes) ? `<div>${escapeHtml(joinPresent(incident.eventTypes))}</div>` : "",
          "<div>Plotted at the published market centroid.</div>",
        ]
          .filter(Boolean)
          .join(""),
      );
    });
    map.on("mouseleave", "incident-points", hidePopup);
    map.on("click", "market-fill", (event) => {
      const code = String(event.features?.[0]?.properties?.market ?? "");
      if (code) selectMarketRef.current(code);
    });
    for (const layer of ["hotspot-hit", "hotspot-core", "hotspot-rings"] as const) {
      map.on("click", layer, selectHotspot);
      map.on("mouseenter", layer, () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", layer, () => {
        map.getCanvas().style.cursor = "";
      });
    }
    map.on("click", "incident-points", (event) => {
      const id = String(event.features?.[0]?.properties?.incidentId ?? "");
      if (id) selectIncidentRef.current(id);
    });
    map.on("click", "clusters", async (event) => {
      if (map.queryRenderedFeatures(event.point, { layers: ["hotspot-hit"] }).length) return;
      const feature = event.features?.[0];
      const clusterId = feature?.properties?.cluster_id;
      const source = map.getSource("incidents") as GeoJSONSource | undefined;
      if (!source || clusterId == null || !feature || feature.geometry.type !== "Point") return;
      const zoom = await source.getClusterExpansionZoom(clusterId);
      map.easeTo({
        center: feature.geometry.coordinates as [number, number],
        zoom,
        duration: reducedMotion ? 0 : 600,
      });
    });

    const observer = new ResizeObserver(() => {
      map.resize();
    });
    observer.observe(host);
    map.once("load", () => {
      map.resize();
      map.fitBounds(mapBoundsForRegion(), { padding: { top: 36, bottom: 64, left: 28, right: 40 }, duration: 0 });
    });

    let frame = 0;
    if (!reducedMotion) {
      const pulse = (time: number) => {
        applyHaloPulse(map, time);
        frame = window.requestAnimationFrame(pulse);
      };
      frame = window.requestAnimationFrame(pulse);
    }
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      popupRef.current?.remove();
      stopWatch();
      portal.style.visibility = "hidden";
      mapRef.current = persistedMap;
    };
  }, [engine, reducedMotion, theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map) return;
    const syncMapData = () => {
      if (!map.getSource("markets")) return;
      syncMapSources(map, incidents, markets);
      if (map.getLayer("market-fill")) {
        map.setPaintProperty("market-fill", "fill-color", countFillExpression(theme) as never);
      }
      if (map.getLayer("market-line")) {
        map.setPaintProperty("market-line", "line-color", [
          "case",
          ["==", ["get", "market"], selectedMarket ?? ""],
          "#e0c07a",
          theme === "light" ? "#3f524a" : "#9bb0a6",
        ]);
        map.setPaintProperty("market-line", "line-width", ["case", ["==", ["get", "market"], selectedMarket ?? ""], 2.2, 1]);
      }
    };
    if (!map.isStyleLoaded() || !map.getSource("markets")) {
      map.once("idle", syncMapData);
      return () => {
        map.off("idle", syncMapData);
      };
    }
    syncMapData();
  }, [incidents, markets, selectedMarket, styleReady, theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const duration = reducedMotion ? 0 : 700;
    if (selectedMarket) {
      const position = marketPosition(selectedMarket, markets);
      if (!position) return;
      map.easeTo({
        center: [position.lon, position.lat],
        zoom: selectedMarket === "SG" || selectedMarket === "HK" ? 7 : 4.4,
        duration,
      });
      return;
    }
    map.resize();
    map.fitBounds(mapBoundsForRegion(), { padding: { top: 36, bottom: 64, left: 28, right: 40 }, duration });
  }, [focusNonce, markets, reducedMotion, selectedMarket]);

  if (engine === "svg") {
    return (
      <SvgThreatMap
        incidents={incidents}
        markets={markets}
        theme={theme}
        selectedMarket={selectedMarket}
        onSelectIncident={onSelectIncident}
        onSelectMarket={onSelectMarket}
      />
    );
  }

  return <div ref={hostRef} className="spatial-canvas" data-spatial="map" data-map-engine={engine} />;
}
