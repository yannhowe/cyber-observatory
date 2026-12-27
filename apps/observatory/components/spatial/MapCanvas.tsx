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
import type { Incident, Market, RegionScope } from "@/lib/types";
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
import { escapeHtml, joinPresent, present } from "./text";
import type { SpatialOverlay } from "./useSpatialChrome";
import "./spatial.css";

let persistedMap: MapLibreMap | null = null;
let persistedMapTheme: "dark" | "light" | null = null;
let persistedMapMotion: boolean | null = null;
let persistedMapReady = false;

type Props = {
  incidents: Incident[];
  markets: Market[];
  overlay: SpatialOverlay;
  theme: "dark" | "light";
  reducedMotion: boolean;
  selectedMarket: string | null;
  focusNonce: number;
  region: RegionScope;
  onSelectIncident: (id: string) => void;
  onSelectMarket: (code: string) => void;
};

function syncMapSources(
  map: MapLibreMap,
  incidents: Incident[],
  markets: Market[],
  overlay: SpatialOverlay,
) {
  (map.getSource("markets") as GeoJSONSource | undefined)?.setData(enrichMarketCollection(incidents, markets, overlay));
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

export default function MapCanvas({
  incidents,
  markets,
  overlay,
  theme,
  reducedMotion,
  selectedMarket,
  focusNonce,
  region,
  onSelectIncident,
  onSelectMarket,
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const incidentsRef = useRef(incidents);
  const marketsRef = useRef(markets);
  const overlayRef = useRef(overlay);
  const selectIncidentRef = useRef(onSelectIncident);
  const selectMarketRef = useRef(onSelectMarket);
  const [styleReady, setStyleReady] = useState(false);

  incidentsRef.current = incidents;
  marketsRef.current = markets;
  overlayRef.current = overlay;
  selectIncidentRef.current = onSelectIncident;
  selectMarketRef.current = onSelectMarket;

  useEffect(() => {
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
          if (persistedMap?.getLayer("hotspot-rings")) {
            const wave = (Math.sin(time / 420) + 1) / 2;
            persistedMap.setPaintProperty("hotspot-rings", "circle-radius", 12 + wave * 14);
            persistedMap.setPaintProperty("hotspot-rings", "circle-opacity", 0.1 + wave * 0.22);
          }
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
    const map = new MapLibreMap({
      container: portal,
      style: blankStyle(theme),
      bounds: mapBoundsForRegion(region),
      fitBoundsOptions: { padding: { top: 36, bottom: 64, left: 28, right: 40 } },
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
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
      const currentOverlay = overlayRef.current;
      map.addSource("world", { type: "geojson", data: worldCollection });
      map.addSource("markets", {
        type: "geojson",
        data: enrichMarketCollection(currentIncidents, currentMarkets, currentOverlay),
      });
      map.addSource("incidents", {
        type: "geojson",
        data: incidentPointCollection(currentIncidents, currentMarkets),
        cluster: true,
        clusterRadius: 46,
        clusterMaxZoom: 7,
      });
      map.addSource("hotspots", { type: "geojson", data: hotspotCollection(currentIncidents, currentMarkets) });
      syncMapSources(map, currentIncidents, currentMarkets, currentOverlay);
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
          "fill-color": [
            "case",
            ["==", ["get", "overlay"], "severity"],
            [
              "match",
              ["downcase", ["coalesce", ["get", "dominantSeverity"], ""]],
              "critical",
              "#d06a52",
              "high",
              "#d0893b",
              "medium",
              "#c4a15a",
              "low",
              "#6f9a82",
              "#8b968e",
            ],
            ["==", ["get", "overlay"], "sector"],
            ["case", ["==", ["coalesce", ["get", "dominantSector"], ""], ""], "#8b968e", "#c9844a"],
            [
              "interpolate",
              ["linear"],
              ["coalesce", ["get", "incidentCount"], 0],
              0,
              theme === "light" ? "#d5ddd6" : "#31443c",
              1,
              "#8a7040",
              8,
              "#c6a15b",
            ],
          ],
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
          "circle-opacity": 0.18,
          "circle-radius": 16,
          "circle-stroke-width": 1.2,
          "circle-stroke-color": "#c6a15b",
        },
      });
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "incidents",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#c9844a",
          "circle-radius": ["step", ["get", "point_count"], 14, 4, 18, 8, 24],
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
    });

    const showPopup = (event: MapLayerMouseEvent, html: string) => {
      popupRef.current?.setLngLat(event.lngLat).setHTML(html).addTo(map);
      map.getCanvas().style.cursor = "pointer";
    };
    const hidePopup = () => {
      popupRef.current?.remove();
      map.getCanvas().style.cursor = "";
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
    map.on("click", "hotspot-rings", (event) => {
      const code = String(event.features?.[0]?.properties?.market ?? "");
      if (code) selectMarketRef.current(code);
    });
    map.on("mouseenter", "hotspot-rings", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "hotspot-rings", () => {
      map.getCanvas().style.cursor = "";
    });
    map.on("click", "incident-points", (event) => {
      const id = String(event.features?.[0]?.properties?.incidentId ?? "");
      if (id) selectIncidentRef.current(id);
    });
    map.on("click", "clusters", async (event) => {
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
      if (!selectedMarket) map.fitBounds(mapBoundsForRegion(region), { padding: { top: 36, bottom: 64, left: 28, right: 40 }, duration: 0 });
    });
    observer.observe(host);
    map.once("load", () => {
      map.resize();
      map.fitBounds(mapBoundsForRegion(region), { padding: { top: 36, bottom: 64, left: 28, right: 40 }, duration: 0 });
    });

    let frame = 0;
    if (!reducedMotion) {
      const pulse = (time: number) => {
        if (map.getLayer("hotspot-rings")) {
          const wave = (Math.sin(time / 420) + 1) / 2;
          map.setPaintProperty("hotspot-rings", "circle-radius", 12 + wave * 14);
          map.setPaintProperty("hotspot-rings", "circle-opacity", 0.1 + wave * 0.22);
        }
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
  }, [reducedMotion, region, theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!styleReady || !map) return;
    const syncMapData = () => {
      if (!map.getSource("markets")) return;
      syncMapSources(map, incidents, markets, overlay);
      if (map.getLayer("market-line")) {
        map.setPaintProperty("market-line", "line-color", [
          "case",
          ["==", ["get", "market"], selectedMarket ?? ""],
          "#e0c07a",
          theme === "light" ? "#3f524a" : "#9bb0a6",
        ]);
        map.setPaintProperty("market-line", "line-width", ["case", ["==", ["get", "market"], selectedMarket ?? ""], 2.2, 1]);
      }
      if (map.getLayer("incident-points")) {
        map.setPaintProperty(
          "incident-points",
          "circle-color",
          overlay === "sector"
            ? ["case", ["==", ["coalesce", ["get", "sector"], ""], ""], "#8b968e", "#c9844a"]
            : [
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
        );
      }
    };
    if (!map.isStyleLoaded() || !map.getSource("markets")) {
      map.once("idle", syncMapData);
      return () => {
        map.off("idle", syncMapData);
      };
    }
    syncMapData();
  }, [incidents, markets, overlay, selectedMarket, styleReady, theme]);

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
    map.fitBounds(mapBoundsForRegion(region), { padding: { top: 36, bottom: 64, left: 28, right: 40 }, duration });
  }, [focusNonce, markets, reducedMotion, region, selectedMarket]);

  return <div ref={hostRef} className="spatial-canvas" data-spatial="map" />;
}
