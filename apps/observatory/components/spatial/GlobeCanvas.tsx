"use client";

import { useEffect, useRef } from "react";
import Globe, { type GlobeInstance } from "globe.gl";
import { MeshPhongMaterial, WebGLRenderer } from "three";
import type { Incident, Market } from "@/lib/types";
import { canUseWebGL, tryCreateWebGLRenderer } from "@/lib/webgl";
import {
  enrichMarketCollection,
  globeArcs,
  globeHomeForRegion,
  globePoints,
  marketHotspots,
  recentIncidentRings,
  marketPosition,
  worldCollection,
} from "./geo";
import { countStepColor } from "./count-scale";
import { escapeHtml, joinPresent, present } from "./text";
import { ensurePortalRoot, watchAnchor } from "./persist-stage";
import "./spatial.css";

let persistedGlobe: GlobeInstance | null = null;
let persistedGlobeTheme: "dark" | "light" | null = null;
let persistedReducedMotion: boolean | null = null;

type Props = {
  incidents: Incident[];
  markets: Market[];
  theme: "dark" | "light";
  reducedMotion: boolean;
  selectedMarket: string | null;
  focusNonce: number;
  timeMs: number;
  onSelectIncident: (id: string) => void;
  onSelectMarket: (code: string) => void;
  onInitFail?: () => void;
};

function globePolygonCollection(incidents: Incident[], markets: Market[]) {
  return [...worldCollection.features, ...enrichMarketCollection(incidents, markets).features];
}

function syncGlobeData(
  globe: GlobeInstance,
  incidents: Incident[],
  markets: Market[],
  theme: "dark" | "light",
  reducedMotion: boolean,
  selectedMarket: string | null,
  timeMs: number,
) {
  const dark = theme !== "light";
  const hotspots = marketHotspots(incidents, markets);
  const max = Math.max(1, ...hotspots.map((spot) => spot.incidentCount));
  const points = globePoints(incidents, markets);
  const arcs = globeArcs(incidents, markets);

  globe
    .polygonsTransitionDuration(0)
    .polygonsData(globePolygonCollection(incidents, markets))
    .polygonCapColor((feature) => {
      const props = (feature as { properties?: Record<string, unknown> }).properties ?? {};
      const code = String(props.market ?? "");
      if (!code) return dark ? "rgba(36, 50, 45, 0.88)" : "rgba(176, 190, 182, 0.92)";
      return countStepColor(Number(props.incidentCount ?? 0), theme);
    })
    .polygonSideColor(() => (dark ? "rgba(18, 28, 24, 0.35)" : "rgba(120, 136, 128, 0.25)"))
    .polygonStrokeColor((feature) => {
      const code = String((feature as { properties?: { market?: string } }).properties?.market ?? "");
      if (code && code === selectedMarket) return dark ? "#e0c07a" : "#8a6420";
      return code ? (dark ? "#8aa090" : "#4d5e56") : dark ? "#24312c" : "#9aaba2";
    })
    .polygonAltitude((feature) => {
      const props = (feature as { properties?: Record<string, unknown> }).properties ?? {};
      const code = String(props.market ?? "");
      if (!code) return 0.004;
      return 0.008 + (Number(props.incidentCount ?? 0) / max) * 0.03;
    })
    .polygonLabel((feature) => {
      const props = (feature as { properties?: Record<string, unknown> }).properties ?? {};
      const code = String(props.market ?? "");
      if (!code) return "";
      return `<div><strong>${escapeHtml(String(props.name ?? code))}</strong><div>${Number(props.incidentCount ?? 0)} incidents</div></div>`;
    })
    .pointsData(points)
    .pointColor(() => "#c6a15b")
    .pointLabel((point) => {
      const row = point as GlobePointLabel;
      const incident = incidents.find((item) => item.id === row.incidentId);
      return [
        `<strong>${escapeHtml(present(row.name) || row.incidentId)}</strong>`,
        row.market ? `<div>${escapeHtml(markets.find((market) => market.code === row.market)?.name ?? row.market)}</div>` : "",
        present(row.severity) ? `<div>Severity: ${escapeHtml(row.severity)}</div>` : "",
        present(row.sector) ? `<div>Sector: ${escapeHtml(row.sector)}</div>` : "",
        incident && joinPresent(incident.eventTypes) ? `<div>${escapeHtml(joinPresent(incident.eventTypes))}</div>` : "",
        "<div>Plotted at the published market centroid.</div>",
      ]
        .filter(Boolean)
        .join("");
    })
    .arcsTransitionDuration(0)
    .arcsData(arcs)
    .arcStartLat("startLat")
    .arcStartLng("startLng")
    .arcEndLat("endLat")
    .arcEndLng("endLng")
    .arcColor(() => ["#c6a15b", "#d06a52"])
    .arcStroke(reducedMotion ? 0.35 : 0.42)
    .arcAltitudeAutoScale(0.35)
    .arcDashLength(reducedMotion ? 1 : 0.38)
    .arcDashGap(reducedMotion ? 0 : 0.22)
    .arcDashAnimateTime(reducedMotion ? 0 : 2400)
    .arcLabel((arc) => `<strong>${escapeHtml(String((arc as { name?: string }).name ?? ""))}</strong>`)
    .ringsData([
      ...hotspots
        .filter((spot) => spot.incidentCount > 0)
        .map((spot) => ({ lat: spot.lat, lng: spot.lon, kind: "hotspot" as const })),
      ...recentIncidentRings(incidents, markets, timeMs),
    ])
    .ringLat("lat")
    .ringLng("lng")
    .ringMaxRadius((ring) => (reducedMotion ? 2.2 : (ring as { kind?: string }).kind === "recent" ? 3.4 : 4.6))
    .ringPropagationSpeed(reducedMotion ? 0 : 1.7)
    .ringRepeatPeriod(reducedMotion ? 0 : 980)
    .ringColor((ring: object) => {
      const recent = (ring as { kind?: string }).kind === "recent";
      return (t: number) =>
        recent ? `rgba(208, 106, 82, ${Math.max(0, 0.85 - t)})` : `rgba(198, 161, 91, ${Math.max(0, 1 - t)})`;
    })
    .ringAltitude(0.01);
}

export default function GlobeCanvas({
  incidents,
  markets,
  theme,
  reducedMotion,
  selectedMarket,
  focusNonce,
  timeMs,
  onSelectIncident,
  onSelectMarket,
  onInitFail,
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const globeRef = useRef<GlobeInstance | null>(null);
  const incidentsRef = useRef(incidents);
  const marketsRef = useRef(markets);
  const selectedMarketRef = useRef(selectedMarket);
  const timeMsRef = useRef(timeMs);
  const selectIncidentRef = useRef(onSelectIncident);
  const selectMarketRef = useRef(onSelectMarket);
  const initFailRef = useRef(onInitFail);
  incidentsRef.current = incidents;
  marketsRef.current = markets;
  selectedMarketRef.current = selectedMarket;
  timeMsRef.current = timeMs;
  selectIncidentRef.current = onSelectIncident;
  selectMarketRef.current = onSelectMarket;
  initFailRef.current = onInitFail;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const fail = () => {
      try {
        persistedGlobe?._destructor();
      } catch {
        // A failed globe must not throw while tearing down.
      }
      persistedGlobe = null;
      persistedGlobeTheme = null;
      persistedReducedMotion = null;
      globeRef.current = null;
      initFailRef.current?.();
    };
    if (
      !canUseWebGL({
        createRenderer: (canvas) => {
          const renderer = tryCreateWebGLRenderer(
            () => new WebGLRenderer({ canvas: canvas as HTMLCanvasElement, failIfMajorPerformanceCaveat: false }),
          );
          if (!renderer) throw new Error("WebGLRenderer unavailable");
          return renderer;
        },
      })
    ) {
      fail();
      return;
    }
    const dark = theme !== "light";
    const portal = ensurePortalRoot("spatial-globe-portal");
    const stopWatch = watchAnchor(portal, () => hostRef.current);
    let lostHandler: ((event: Event) => void) | null = null;
    let lostCanvas: HTMLCanvasElement | null = null;
    const bindContextLost = (globe: GlobeInstance) => {
      try {
        lostCanvas = globe.renderer().domElement;
        lostHandler = (event: Event) => {
          event.preventDefault();
          fail();
        };
        lostCanvas.addEventListener("webglcontextlost", lostHandler, false);
      } catch {
        fail();
      }
    };
    if (persistedGlobe && persistedGlobeTheme === theme && persistedReducedMotion === reducedMotion) {
      try {
        globeRef.current = persistedGlobe;
        persistedGlobe.width(host.clientWidth).height(host.clientHeight);
        persistedGlobe.controls().autoRotate = !reducedMotion;
        syncGlobeData(
          persistedGlobe,
          incidentsRef.current,
          marketsRef.current,
          theme,
          reducedMotion,
          selectedMarketRef.current,
          timeMsRef.current,
        );
        bindContextLost(persistedGlobe);
      } catch {
        stopWatch();
        fail();
        return;
      }
      const observer = new ResizeObserver(() => {
        persistedGlobe?.width(host.clientWidth).height(host.clientHeight);
      });
      observer.observe(host);
      return () => {
        observer.disconnect();
        stopWatch();
        if (lostCanvas && lostHandler) lostCanvas.removeEventListener("webglcontextlost", lostHandler);
        portal.style.visibility = "hidden";
        globeRef.current = persistedGlobe;
      };
    }
    if (persistedGlobe) {
      try {
        persistedGlobe._destructor();
      } catch {
        // Continue and rebuild after a previous instance failed to dispose.
      }
      persistedGlobe = null;
      portal.replaceChildren();
    }
    let globe: GlobeInstance;
    try {
      globe = new Globe(portal, { animateIn: !reducedMotion, waitForGlobeReady: false })
        .width(host.clientWidth)
        .height(host.clientHeight)
        .backgroundColor(dark ? "#0c100e" : "#e8e1d2")
        .showAtmosphere(true)
        .atmosphereColor(dark ? "#7f9b8c" : "#8aa090")
        .atmosphereAltitude(0.14)
        .globeMaterial(
          new MeshPhongMaterial({
            color: dark ? "#13201b" : "#d5e0d8",
            emissive: dark ? "#07110e" : "#c5d2ca",
            shininess: 8,
          }),
        )
        .showGraticules(true)
        .polygonGeoJsonGeometry("geometry")
        .polygonsTransitionDuration(0)
        .pointLat("lat")
        .pointLng("lon")
        .pointAltitude(0.012)
        .pointRadius(0.38)
        .pointsMerge(false)
        .arcsTransitionDuration(0)
        .arcDashAnimateTime(reducedMotion ? 0 : 1800)
        .arcStroke(reducedMotion ? 0.4 : 0.55)
        .ringMaxRadius(reducedMotion ? 2.4 : 5.2)
        .ringPropagationSpeed(reducedMotion ? 0 : 2.1)
        .ringRepeatPeriod(reducedMotion ? 0 : 700)
        .onPointClick((point) => {
          const id = String((point as { incidentId?: string }).incidentId ?? "");
          if (id) selectIncidentRef.current(id);
        })
        .onPolygonClick((polygon) => {
          const code = String((polygon as { properties?: { market?: string } }).properties?.market ?? "");
          if (code) selectMarketRef.current(code);
        })
        .onArcClick((arc) => {
          const id = String((arc as { incidentId?: string }).incidentId ?? "");
          if (id) selectIncidentRef.current(id);
        });
    } catch {
      stopWatch();
      fail();
      return;
    }

    try {
      const controls = globe.controls();
      controls.autoRotate = !reducedMotion;
      controls.autoRotateSpeed = 0.35;
      controls.enableDamping = !reducedMotion;
      globe.pointOfView(globeHomeForRegion(), 0);
      globeRef.current = globe;
      persistedGlobe = globe;
      persistedGlobeTheme = theme;
      persistedReducedMotion = reducedMotion;
      syncGlobeData(
        globe,
        incidentsRef.current,
        marketsRef.current,
        theme,
        reducedMotion,
        selectedMarketRef.current,
        timeMsRef.current,
      );
      bindContextLost(globe);

      const observer = new ResizeObserver(() => {
        globe.width(host.clientWidth).height(host.clientHeight);
      });
      observer.observe(host);
      const stopRotate = () => {
        controls.autoRotate = false;
      };
      portal.addEventListener("pointerdown", stopRotate);

      return () => {
        observer.disconnect();
        stopWatch();
        portal.removeEventListener("pointerdown", stopRotate);
        if (lostCanvas && lostHandler) lostCanvas.removeEventListener("webglcontextlost", lostHandler);
        portal.style.visibility = "hidden";
        globeRef.current = persistedGlobe;
      };
    } catch {
      stopWatch();
      fail();
    }
  }, [reducedMotion, theme]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    try {
      syncGlobeData(globe, incidents, markets, theme, reducedMotion, selectedMarket, timeMs);
    } catch {
      initFailRef.current?.();
    }
  }, [incidents, markets, reducedMotion, selectedMarket, theme, timeMs]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    try {
      if (!selectedMarket) {
        globe.pointOfView(globeHomeForRegion(), reducedMotion ? 0 : 700);
        return;
      }
      const position = marketPosition(selectedMarket, markets);
      if (!position) return;
      globe.controls().autoRotate = false;
      globe.pointOfView({ lat: position.lat, lng: position.lon, altitude: 1.45 }, reducedMotion ? 0 : 900);
    } catch {
      initFailRef.current?.();
    }
  }, [focusNonce, markets, reducedMotion, selectedMarket]);

  return <div ref={hostRef} className="spatial-canvas" data-spatial="globe" />;
}

type GlobePointLabel = {
  incidentId: string;
  name: string;
  market: string;
  severity: string;
  sector: string;
};
