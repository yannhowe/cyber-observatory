"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutDashboard, Moon, Search, Share2, Sun, Table2 } from "lucide-react";
import { AnalyticsView } from "@/components/charts/AnalyticsView";
import { DirectoryView } from "@/components/directory/DirectoryView";
import { NetworkView } from "@/components/graph/NetworkView";
import { GlobeView } from "@/components/spatial/GlobeView";
import { MapView } from "@/components/spatial/MapView";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HydrationSkeleton } from "@/components/motion/HydrationSkeleton";
import { MotionProvider, useMotion } from "@/components/motion/MotionProvider";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { SlidingPills } from "@/components/motion/SlidingPills";
import { TiltCard } from "@/components/motion/TiltCard";
import { findIncident, incidentLookupToken, redirectsFromMeta } from "@/lib/codes";
import { loadObservatoryData } from "@/lib/data";
import { UNCLASSIFIED_CONTROL, controlCategoryLabel } from "@/lib/controlCategories";
import { applyFilters, dateBounds, EMPTY_FILTERS, uniqueSorted, withPlaybackClock } from "@/lib/filters";
import { incidentsForActor, incidentsForOrganisation } from "@/lib/directory";
import {
  actorNameForKey,
  applyGraphExplore,
  applyGraphFocus,
  companyNameForKey,
  incidentsForControlCategory,
  incidentsForEventType,
  incidentsForSector,
  nodeIdForDrawer,
} from "@/lib/graph-url";
import { incidentsForIds, incidentsForMarket } from "@/lib/market-list";
import { resolveSliceMembers } from "@/lib/slice";
import { incidentInScope, visibleIncidentMarkets, visibleMarkets } from "@/lib/region";
import { reportedAffectedIndividuals, uniqueVictimOrganisations } from "@/lib/metrics";
import {
  DEFAULT_DIRECTORY_SORT,
  defaultSession,
  homeSession,
  readInitialSession,
  readSessionFromLocation,
  shareableUrl,
  writeSessionUrl,
  writeStoredSession,
  type HistoryMode,
} from "@/lib/session";
import { clampDateWindow, dateToMs, persistWindowBound } from "@/lib/time";
import { probeWebGLContext } from "@/lib/webgl";
import type {
  FilterState,
  GraphNode,
  Incident,
  ObservatoryData,
  PresetView,
  SessionState,
  SpatialSurface,
  VizSelection,
} from "@/lib/types";
import { ActivityTicker } from "./ActivityTicker";
import { CommandPalette } from "./CommandPalette";
import { DetailDrawer } from "./DetailDrawer";
import { FilterRail, secondaryFilterCount } from "./FilterRail";
import { GlobalFilters } from "./GlobalFilters";
import { TimeScrubber } from "./TimeScrubber";

const VIEWS: { id: PresetView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "graph", label: "Graph", icon: Share2 },
  { id: "directory", label: "Directory", icon: Table2 },
];

function toggleValue(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function drawerGroupIncidents(incidents: Incident[], session: SessionState) {
  if (session.groupKind === "company") return incidentsForOrganisation(incidents, session.groupKey);
  if (session.groupKind === "adversary") return incidentsForActor(incidents, session.groupKey);
  if (session.groupKind === "sector") return incidentsForSector(incidents, session.groupKey);
  if (session.groupKind === "event") return incidentsForEventType(incidents, session.groupKey);
  if (session.groupKind === "control") return incidentsForControlCategory(incidents, session.groupKey);
  return [];
}

function drawerGroupTitle(incidents: Incident[], session: SessionState) {
  if (session.groupKind === "company") return companyNameForKey(incidents, session.groupKey);
  if (session.groupKind === "adversary") return actorNameForKey(incidents, session.groupKey);
  if (session.groupKind === "control") return controlCategoryLabel(session.groupKey);
  return session.groupKey;
}

export function ObservatoryApp() {
  return (
    <MotionProvider>
      <ObservatoryShell />
    </MotionProvider>
  );
}

function ObservatoryShell() {
  const { toast } = useMotion();
  const [data, setData] = useState<ObservatoryData | null>(null);
  const [error, setError] = useState("");
  const [session, setSession] = useState<SessionState>(defaultSession);
  const [hydrated, setHydrated] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [reduceMotion, setReduceMotion] = useState(false);
  const [webglNotice, setWebglNotice] = useState(false);
  const historyMode = useRef<HistoryMode>("replace");
  const skipUrlWrite = useRef(false);
  const mastheadRef = useRef<HTMLElement>(null);
  const webglFallbackApplied = useRef(false);
  const webglNoticeDismissed = useRef(false);
  const scrollToAnalytics = useRef(false);

  const filters = withPlaybackClock(session.filters);
  const view = session.view;

  function commitSession(
    next: SessionState | ((current: SessionState) => SessionState),
    mode: HistoryMode = "replace",
  ) {
    historyMode.current = mode;
    setSession(next);
  }

  useEffect(() => {
    const storedTheme = window.localStorage.getItem("observatory-theme");
    if (storedTheme === "light" || storedTheme === "dark") setTheme(storedTheme);
    const params = new URLSearchParams(window.location.search);
    if ((params.get("tab") ?? params.get("view")) === "analytics") {
      scrollToAnalytics.current = true;
    }
    setSession(readInitialSession());
    setReduceMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setHydrated(true);
    const onPop = () => {
      skipUrlWrite.current = true;
      setSession(readSessionFromLocation());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.classList.toggle("light", theme === "light");
    window.localStorage.setItem("observatory-theme", theme);
  }, [theme]);

  useEffect(() => {
    loadObservatoryData()
      .then(setData)
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Unable to load observatory data.");
      });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeStoredSession(session);
    if (skipUrlWrite.current) {
      skipUrlWrite.current = false;
      return;
    }
    writeSessionUrl(session, historyMode.current);
    historyMode.current = "replace";
  }, [session, hydrated]);

  useEffect(() => {
    if (!hydrated || webglFallbackApplied.current) return;
    if (probeWebGLContext()) return;
    webglFallbackApplied.current = true;
    if (!webglNoticeDismissed.current) setWebglNotice(true);
    commitSession((current) => (current.spatial === "map" ? current : { ...current, spatial: "map" }));
  }, [hydrated]);

  const handleGlobeWebGLFail = useCallback(() => {
    if (!webglNoticeDismissed.current) setWebglNotice(true);
    commitSession((current) =>
      current.spatial === "globe" || current.spatial === "map" ? current : { ...current, spatial: "map" },
    );
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const incidents = useMemo(() => (data ? applyFilters(data.incidents, filters) : []), [data, filters]);
  const uniqueOrgs = useMemo(() => uniqueVictimOrganisations(incidents), [incidents]);
  const affected = useMemo(() => reportedAffectedIndividuals(incidents), [incidents]);
  const bounds = useMemo(() => (data ? dateBounds(data.incidents) : { min: "", max: "" }), [data]);
  const timeMs = dateToMs(filters.to || bounds.max);

  useEffect(() => {
    if (!hydrated || !data || view !== "overview" || !scrollToAnalytics.current) return;
    const frame = window.requestAnimationFrame(() => {
      const node = document.getElementById("overview-analytics");
      if (!node) return;
      scrollToAnalytics.current = false;
      node.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [data, hydrated, paletteOpen, reduceMotion, view]);

  useEffect(() => {
    const node = mastheadRef.current;
    if (!node) return;
    const apply = () => {
      document.documentElement.style.setProperty(
        "--masthead-height",
        `${Math.ceil(node.getBoundingClientRect().height)}px`,
      );
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [data]);

  const selected = data && session.incidentId ? findIncident(data.incidents, session.incidentId, redirectsFromMeta(data.meta)) : null;
  const selectedMarket = session.country || null;
  const sliceIncidentIds = useMemo(() => {
    if (!data || !session.slice) return [];
    return (
      resolveSliceMembers(session.slice, data.incidents, filters, {
        stack: session.stack,
        sankey: session.sankey,
        unclassified: session.unclassified,
        from: filters.from,
        to: filters.to,
      }) ?? []
    );
  }, [data, filters, session.sankey, session.slice, session.stack, session.unclassified]);
  const selectedGroup = session.slice
    ? {
        kind: "slice" as const,
        title: session.sliceTitle || "Selected slice",
        subtitle: "Published incidents in this chart slice.",
        incidentIds: sliceIncidentIds,
      }
    : session.groupKind && session.groupKey
      ? { kind: session.groupKind, key: session.groupKey, name: data ? drawerGroupTitle(data.incidents, session) : session.groupKey }
      : null;
  const graphNodeId = session.node || (data ? nodeIdForDrawer(session, data.incidents) : "");

  useEffect(() => {
    if (!data || !bounds.min || !bounds.max) return;
    const currentFrom = session.filters.from;
    const currentTo = session.filters.to || session.filters.asOf || session.filters.playbackDate;
    if (!currentFrom && !currentTo) return;
    const clamped = clampDateWindow(
      currentFrom || bounds.min,
      currentTo || bounds.max,
      bounds.min,
      bounds.max,
      "both",
    );
    const nextFrom = persistWindowBound(clamped.from, bounds.min);
    const nextTo = currentTo ? clamped.to : "";
    const clockInSync =
      !currentTo ||
      (session.filters.to === clamped.to &&
        session.filters.asOf === clamped.to &&
        session.filters.playbackDate === clamped.to);
    if (nextFrom === currentFrom && nextTo === (session.filters.to || "") && clockInSync) return;
    patchFilters({
      from: nextFrom,
      ...(currentTo ? { to: clamped.to, asOf: clamped.to, playbackDate: clamped.to } : {}),
    });
  }, [bounds.max, bounds.min, data, session.filters.asOf, session.filters.from, session.filters.playbackDate, session.filters.to]);

  const facets = useMemo(() => {
    if (!data) {
      return { markets: [], sectors: [], eventTypes: [], controlCategories: [] };
    }
    const scoped = data.incidents.filter((incident) =>
      incidentInScope(incident, { ...EMPTY_FILTERS, region: filters.region }),
    );
    const recorded = uniqueSorted(scoped.flatMap((incident) => incident.controlCategories ?? []));
    return {
      markets: visibleMarkets(data.markets, filters).map((market) => market.code),
      sectors: uniqueSorted(scoped.flatMap((incident) => incident.sectors)),
      eventTypes: uniqueSorted(scoped.flatMap((incident) => incident.eventTypes)),
      controlCategories: [
        ...recorded,
        ...(scoped.some((incident) => !(incident.controlCategories ?? []).length)
          ? [UNCLASSIFIED_CONTROL]
          : []),
      ],
    };
  }, [data, filters.region]);

  function patchSession(patch: Partial<SessionState>, mode: HistoryMode = "replace") {
    commitSession((current) => ({ ...current, ...patch }), mode);
  }

  function patchFilters(patch: Partial<FilterState>) {
    commitSession((current) => ({
      ...current,
      filters: withPlaybackClock({ ...current.filters, ...patch }),
    }));
  }

  function resetAllFilters() {
    commitSession(
      (current) => ({
        ...current,
        filters: withPlaybackClock({ ...EMPTY_FILTERS }),
        incidentId: "",
        country: "",
        groupKind: "",
        groupKey: "",
        slice: "",
        sliceTitle: "",
        node: "",
        lens: "evidence",
      }),
      "push",
    );
    toast("Filters reset");
  }

  function resetToHome() {
    setPaletteOpen(false);
    setFiltersOpen(false);
    commitSession(homeSession(), "push");
    toast("Returned home");
  }

  function selectIncident(incident: Incident | null) {
    commitSession((current) => {
      if (!incident) {
        return {
          ...current,
          incidentId: "",
          country: "",
          groupKind: "",
          groupKey: "",
          node: current.view === "graph" ? "" : current.node,
          lens: "evidence",
        };
      }
      const keepCountry = Boolean(current.country && incident.markets.includes(current.country));
      const keepGroup = Boolean(current.groupKind && current.groupKey && drawerGroupIncidents([incident], current).length);
      return {
        ...current,
        incidentId: incidentLookupToken(incident),
        country: keepCountry ? current.country : "",
        groupKind: keepGroup ? current.groupKind : "",
        groupKey: keepGroup ? current.groupKey : "",
        node: current.view === "graph" ? `incident:${incident.id}` : current.node,
        lens: "evidence",
      };
    }, "push");
  }

  function selectListedIncident(incident: Incident) {
    commitSession(
      (current) => ({
        ...current,
        incidentId: incidentLookupToken(incident),
        node: current.view === "graph" ? `incident:${incident.id}` : current.node,
        lens: "evidence",
      }),
      "push",
    );
  }

  function selectMarket(code: string) {
    commitSession(
      (current) => ({
        ...current,
        incidentId: "",
        country: code,
        groupKind: "",
        groupKey: "",
        slice: "",
        sliceTitle: "",
        node: current.view === "graph" ? `market:${code}` : current.node,
        lens: "evidence",
      }),
      "push",
    );
  }

  function selectCompany(key: string, name: string) {
    commitSession(
      (current) => ({
        ...current,
        incidentId: "",
        country: "",
        groupKind: "company",
        groupKey: key,
        slice: "",
        sliceTitle: "",
        node: current.view === "graph" ? (key.startsWith("id:") ? `organisation:${key.slice(3)}` : current.node) : current.node,
        lens: "evidence",
      }),
      "push",
    );
    void name;
  }

  function selectAdversary(key: string, name: string) {
    commitSession(
      (current) => ({
        ...current,
        incidentId: "",
        country: "",
        groupKind: "adversary",
        groupKey: key,
        slice: "",
        sliceTitle: "",
        node: current.view === "graph" ? `actor:${name}` : current.node,
        lens: "evidence",
      }),
      "push",
    );
  }

  function selectSlice(title: string, incidentIds: string[], subtitle?: string, sliceToken?: string) {
    commitSession(
      (current) => ({
        ...current,
        view: "overview",
        incidentId: "",
        country: "",
        groupKind: "",
        groupKey: "",
        slice: sliceToken || (incidentIds.length ? `ids:${incidentIds.join(",")}` : current.slice),
        sliceTitle: title,
        lens: "evidence",
      }),
      "push",
    );
    void subtitle;
  }

  function backToList() {
    commitSession((current) => {
      const restored = {
        ...current,
        incidentId: "",
        lens: "evidence" as const,
      };
      return {
        ...restored,
        node: current.view === "graph" ? nodeIdForDrawer({ ...restored, node: "" }, data?.incidents ?? []) : current.node,
      };
    }, "push");
  }

  function closeDrawer() {
    commitSession(
      (current) => ({
        ...current,
        incidentId: "",
        country: "",
        groupKind: "",
        groupKey: "",
        slice: "",
        sliceTitle: "",
        node: current.node,
        lens: "evidence",
      }),
      "push",
    );
  }

  function onSelect(selection: VizSelection) {
    if (!data) return;
    if (selection.kind === "incident") {
      selectIncident(findIncident(data.incidents, selection.id, redirectsFromMeta(data.meta)));
      return;
    }
    if (selection.kind === "market") {
      selectMarket(selection.id);
      return;
    }
    if (selection.kind === "group") {
      selectSlice(selection.title, selection.incidentIds, selection.subtitle, selection.slice);
      return;
    }
    const incidentId = selection.id.replace(/^incident:/, "");
    selectIncident(findIncident(data.incidents, incidentId, redirectsFromMeta(data.meta)));
  }

  const focusGraphNode = useCallback((node: GraphNode | null) => {
    commitSession((current) => applyGraphFocus(current, node), "push");
  }, []);

  const exploreGraphNode = useCallback(
    (node: GraphNode | null) => {
      if (!data) return;
      commitSession((current) => applyGraphExplore(current, node, data.incidents), "push");
    },
    [data],
  );

  if (error) {
    return (
      <main className="stage">
        <h1>JAPAC Open Directory of Cyber Incidents</h1>
        <p>{error}</p>
      </main>
    );
  }

  if (!data) {
    return <HydrationSkeleton />;
  }

  const viz = { data, filters, onSelect, timeMs, playing: false };
  const shareUrl = typeof window === "undefined" ? "" : shareableUrl(session);
  const directoryCopy =
    "Public, evidence-backed JAPAC directory of real cyber incidents. Counts are published records, not attack rates.";
  const showGlobe = session.spatial !== "map";
  const showMap = session.spatial !== "globe";

  return (
    <div className={`shell${reduceMotion ? " reduce-motion" : ""}`}>
      <header className="masthead" ref={mastheadRef}>
        <button
          type="button"
          className="brand"
          onClick={resetToHome}
          aria-label="Return home and clear filters"
        >
          <span className="reticle" aria-hidden="true" />
          <span className="brand-copy">
            <h1 className="reveal-heading">JAPAC Open Directory of Cyber Incidents</h1>
            <p>JAPAC evidence-backed record</p>
          </span>
        </button>
        <div className="mast-actions">
          <Button type="button" variant="outline" onClick={() => setPaletteOpen(true)}>
            <Search data-icon="inline-start" />
            Search
            <kbd>⌘K</kbd>
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
              >
                {theme === "dark" ? <Sun /> : <Moon />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{theme === "dark" ? "Light theme" : "Dark theme"}</TooltipContent>
          </Tooltip>
        </div>
      </header>

      <ActivityTicker incidents={incidents} onSelect={selectIncident} />

      <FilterRail
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        filters={filters}
        facets={facets}
        onToggle={(key, value) => patchFilters({ [key]: toggleValue(filters[key] ?? [], value) })}
        onClear={resetAllFilters}
      />

      <div className="workspace">
        <main className="stage">
          <GlobalFilters
            industries={facets.sectors}
            markets={visibleMarkets(data.markets, filters)}
            selectedIndustry={filters.sectors[0] ?? ""}
            selectedLocation={filters.markets[0] ?? ""}
            query={filters.query}
            resultCount={incidents.length}
            moreFiltersOpen={filtersOpen}
            moreFiltersCount={secondaryFilterCount(filters)}
            onIndustry={(value) => patchFilters({ sectors: value ? [value] : [], industry: value ? [value] : [] })}
            onLocation={(value) => patchFilters({ markets: value ? [value] : [], location: value ? [value] : [] })}
            onQuery={(query) => patchFilters({ query })}
            onToggleMoreFilters={() => setFiltersOpen((open) => !open)}
            onReset={resetAllFilters}
          />

          <TimeScrubber
            min={bounds.min}
            max={bounds.max}
            from={filters.from}
            to={filters.to}
            onChange={(next) => {
              const currentFrom = filters.from || bounds.min;
              const currentTo = filters.to || bounds.max;
              const clamped = clampDateWindow(next.from, next.to, bounds.min, bounds.max, "both");
              const fromMoved = clamped.from !== currentFrom;
              const toMoved = clamped.to !== currentTo;
              patchFilters({
                from: fromMoved || filters.from ? persistWindowBound(clamped.from, bounds.min) : "",
                ...(toMoved || filters.to
                  ? { to: clamped.to, asOf: clamped.to, playbackDate: clamped.to }
                  : {}),
              });
            }}
          />

          <Tabs className="view-tabs" value={view} onValueChange={(next) => patchSession({ view: next as PresetView }, "push")}>
            <SlidingPills activeKey={view} className="view-tabs-pills">
              <TabsList className="view-tabs-list" aria-label="Preset views">
                {VIEWS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <TabsTrigger key={item.id} value={item.id} className="view-tabs-trigger">
                      <Icon data-icon="inline-start" aria-hidden="true" />
                      {item.label}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </SlidingPills>
          </Tabs>

          <div className="stage-body" key={`${view}-${filters.region}-${filters.sectors.join()}-${filters.markets.join()}`} data-empty-results={incidents.length === 0 ? "true" : "false"}>
            {view === "overview" && (
              <div className="overview-stack">
                <section className="observatory-focal">
                  <div className="focal-copy">
                    <p className="briefing">{directoryCopy}</p>
                    <p className="muted telemetry">
                      {incidents.length} incidents
                      {filters.sectors[0] ? ` · ${filters.sectors[0]}` : ""}
                      {filters.markets[0] ? ` · ${filters.markets[0]}` : " · JPAC"}
                    </p>
                  </div>
                  {webglNotice ? (
                    <div className="webgl-notice" role="status">
                      <span>3D Globe requires WebGL. Showing the 2D Map.</span>
                      <button
                        type="button"
                        onClick={() => {
                          webglNoticeDismissed.current = true;
                          setWebglNotice(false);
                        }}
                        aria-label="Dismiss WebGL notice"
                      >
                        Dismiss
                      </button>
                    </div>
                  ) : null}
                  {showGlobe ? (
                    <div className="focal-stage">
                      <GlobeView
                        {...viz}
                        surface={session.spatial}
                        onSurface={(spatial: SpatialSurface) => patchSession({ spatial }, "push")}
                        onWebGLFail={handleGlobeWebGLFail}
                      />
                    </div>
                  ) : null}
                  {showMap ? (
                    <MapView
                      {...viz}
                      surface={session.spatial}
                      onSurface={(spatial: SpatialSurface) => patchSession({ spatial }, "push")}
                    />
                  ) : null}
                </section>
                <section id="overview-analytics" className="overview-analytics">
                  <div className="readout reveal-stagger">
                    <TiltCard>
                      <RollingNumber value={incidents.length} />
                      <span>real incidents</span>
                    </TiltCard>
                    <TiltCard>
                      <RollingNumber value={uniqueOrgs} />
                      <span>unique victim organisations</span>
                    </TiltCard>
                    <TiltCard>
                      {affected.reported ? (
                        <RollingNumber value={affected.sum} grouped />
                      ) : (
                        <strong>—</strong>
                      )}
                      <span>reported affected individuals</span>
                      <em>
                        reported on {affected.reported} of {affected.total} incidents
                      </em>
                    </TiltCard>
                    <TiltCard>
                      <RollingNumber value={new Set(incidents.flatMap((incident) => visibleIncidentMarkets(incident.markets, filters))).size} />
                      <span>markets with incidents</span>
                    </TiltCard>
                    <TiltCard>
                      <RollingNumber value={new Set(incidents.flatMap((incident) => incident.sectors)).size} />
                      <span>industries with incidents</span>
                    </TiltCard>
                    <TiltCard>
                      <RollingNumber value={new Set(incidents.flatMap((incident) => incident.actors)).size} />
                      <span>attributed actors</span>
                    </TiltCard>
                    <TiltCard>
                      <RollingNumber value={new Set(incidents.flatMap((incident) => incident.taxonomy.map((term) => term.id))).size} />
                      <span>ATT&amp;CK techniques</span>
                    </TiltCard>
                  </div>
                  <section className="panel">
                    <div className="panel-head">
                      <h2 className="reveal-heading">Published incidents</h2>
                    </div>
                    <AnalyticsView
                      {...viz}
                      stackMode={session.stack}
                      sankeyMode={session.sankey}
                      breakdownMode={session.breakdown}
                      includeUnclassified={session.unclassified}
                      slice={session.slice}
                      onStackMode={(stack) => patchSession({ stack }, "push")}
                      onSankeyMode={(sankey) => patchSession({ sankey }, "push")}
                      onBreakdownMode={(breakdown) => patchSession({ breakdown }, "push")}
                      onUnclassified={(unclassified) => patchSession({ unclassified }, "push")}
                      onSlice={(slice, title) =>
                        patchSession(
                          slice
                            ? { slice, sliceTitle: title || session.sliceTitle, incidentId: "" }
                            : { slice: "", sliceTitle: "", incidentId: "" },
                          "push",
                        )
                      }
                    />
                  </section>
                </section>
              </div>
            )}

            {view === "graph" && (
              <section className="panel">
                <div className="panel-head">
                  <h2>Relationship graph</h2>
                  <p>
                    {data.incidents.some((incident) => incident.actors.length)
                      ? "Actor nodes appear when a public source names an actor. The default Focused view keeps the highest-degree clusters and most recent linked incidents."
                      : "No actor attribution is present in the current export"}
                  </p>
                </div>
                <NetworkView
                  {...viz}
                  scope={session.graph}
                  selectedNodeId={graphNodeId}
                  graphQuery={session.graphQuery}
                  enabledTypes={session.graphTypes}
                  onScopeChange={(graph) =>
                    patchSession({ graph, node: "", incidentId: "", country: "", groupKind: "", groupKey: "" }, "push")
                  }
                  onQueryChange={(graphQuery) => patchSession({ graphQuery })}
                  onTypesChange={(graphTypes) => patchSession({ graphTypes }, "push")}
                  onNodeFocus={focusGraphNode}
                  onNodeExplore={exploreGraphNode}
                  detailsOpen={Boolean(session.incidentId || session.country || session.groupKind)}
                  onClearFocus={() =>
                    patchSession({ node: "", incidentId: "", country: "", groupKind: "", groupKey: "" }, "push")
                  }
                />
              </section>
            )}

            {view === "directory" && (
              <DirectoryView
                incidents={incidents}
                sources={data?.sources ?? []}
                selectedIncidentId={selected?.id}
                onSelectIncident={selectIncident}
                onSelectCompany={selectCompany}
                onSelectAdversary={selectAdversary}
                tab={session.directoryTab}
                query={session.directoryQuery}
                sort={{ column: session.directorySort, direction: session.directoryDir }}
                onTabChange={(directoryTab) =>
                  patchSession(
                    {
                      directoryTab,
                      directorySort: DEFAULT_DIRECTORY_SORT[directoryTab].column,
                      directoryDir: DEFAULT_DIRECTORY_SORT[directoryTab].direction,
                    },
                    "push",
                  )
                }
                onQueryChange={(directoryQuery) => patchSession({ directoryQuery })}
                onSortChange={(sort) => patchSession({ directorySort: sort.column, directoryDir: sort.direction }, "push")}
              />
            )}

          </div>
        </main>
      </div>

      <footer className="footer">
        Built and maintained by Yann Howe Kwan · Sources are public reports · Full article text is not published
      </footer>

      <CommandPalette
        open={paletteOpen}
        incidents={incidents}
        onClose={() => setPaletteOpen(false)}
        onView={(next) => {
          if (next === "analytics") {
            scrollToAnalytics.current = true;
            patchSession({ view: "overview" }, "push");
          } else {
            patchSession({ view: next }, "push");
          }
          setPaletteOpen(false);
        }}
        onIncident={(incident) => {
          selectIncident(incident);
          setPaletteOpen(false);
        }}
        onClearFilters={() => {
          resetAllFilters();
          setPaletteOpen(false);
        }}
        onToggleTheme={() => {
          setTheme((current) => (current === "dark" ? "light" : "dark"));
          setPaletteOpen(false);
        }}
      />

      {(selected || selectedMarket || selectedGroup) && (
        <DetailDrawer
          incident={selected}
          market={
            selectedMarket
              ? data.markets.find((market) => market.code === selectedMarket) ?? {
                  code: selectedMarket,
                  name: selectedMarket,
                  incidentCount: 0,
                  severityBreakdown: { critical: 0, high: 0, medium: 0, low: 0, unspecified: 0 },
                  lat: 0,
                  lon: 0,
                }
              : null
          }
          marketIncidents={selectedMarket ? incidentsForMarket(incidents, selectedMarket) : []}
          group={
            selectedGroup
              ? selectedGroup.kind === "slice"
                ? {
                    title: selectedGroup.title,
                    subtitle: selectedGroup.subtitle || "Published incidents in this chart slice.",
                    incidents: incidentsForIds(incidents, selectedGroup.incidentIds),
                  }
                : {
                    title: selectedGroup.name,
                    incidents: drawerGroupIncidents(incidents, session),
                  }
              : null
          }
          incidents={data.incidents}
          shareUrl={shareUrl}
          lens={session.lens}
          onLensChange={(lens) => patchSession({ lens }, "push")}
          onClose={closeDrawer}
          onSelectPeer={selectIncident}
          onSelectMarketIncident={selectListedIncident}
          onBackToMarket={backToList}
        />
      )}
    </div>
  );
}
