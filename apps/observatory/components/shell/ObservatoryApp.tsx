"use client";

import { useEffect, useMemo, useState } from "react";
import { Filter, Moon, Search, Sun } from "lucide-react";
import { AnalyticsView } from "@/components/charts/AnalyticsView";
import { DirectoryView } from "@/components/directory/DirectoryView";
import { NetworkView } from "@/components/graph/NetworkView";
import { GlobeView } from "@/components/spatial/GlobeView";
import { MapView } from "@/components/spatial/MapView";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HydrationSkeleton } from "@/components/motion/HydrationSkeleton";
import { MotionProvider, useMotion } from "@/components/motion/MotionProvider";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { SlidingPills } from "@/components/motion/SlidingPills";
import { TiltCard } from "@/components/motion/TiltCard";
import { findIncident, incidentLookupToken, redirectsFromMeta } from "@/lib/codes";
import { loadObservatoryData } from "@/lib/data";
import { controlCategoryLabel, incidentControlCategories, UNCLASSIFIED_CONTROL } from "@/lib/controlCategories";
import { applyFilters, dateBounds, EMPTY_FILTERS, uniqueSorted, withPlaybackClock } from "@/lib/filters";
import { incidentsForActor, incidentsForOrganisation } from "@/lib/directory";
import { incidentsForMarket } from "@/lib/market-list";
import { incidentInScope, regionAllowsMarket, visibleIncidentMarkets, visibleMarkets } from "@/lib/region";
import { formatDate } from "@/lib/format";
import { reportedAffectedIndividuals, uniqueVictimOrganisations } from "@/lib/metrics";
import {
  defaultSession,
  readInitialSession,
  shareableUrl,
  writeSessionUrl,
  writeStoredSession,
} from "@/lib/session";
import { clampDateWindow, dateToMs, persistWindowBound } from "@/lib/time";
import type {
  FilterState,
  Incident,
  ObservatoryData,
  PresetView,
  RegionScope,
  SessionState,
  VizSelection,
} from "@/lib/types";
import { AccountBrief } from "./AccountBrief";
import { ActivityTicker } from "./ActivityTicker";
import { CommandPalette } from "./CommandPalette";
import { DetailDrawer } from "./DetailDrawer";
import { FilterRail } from "./FilterRail";
import { GlobalFilters } from "./GlobalFilters";
import { TimeScrubber } from "./TimeScrubber";

const VIEWS: { id: PresetView; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "map", label: "Map" },
  { id: "brief", label: "Record" },
  { id: "explorer", label: "Incidents" },
  { id: "graph", label: "Graph" },
  { id: "directory", label: "Directory" },
];

function toggleValue(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function ControlCategoryChips({ categories }: { categories: string[] | undefined }) {
  const recorded = incidentControlCategories(categories);
  if (!recorded.length) {
    return (
      <span className="control-chip-row">
        <Badge variant="outline">Unclassified</Badge>
      </span>
    );
  }
  return (
    <span className="control-chip-row">
      {recorded.map((id) => (
        <Badge key={id} variant="outline">
          {controlCategoryLabel(id)}
        </Badge>
      ))}
    </span>
  );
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
  const [selected, setSelected] = useState<Incident | null>(null);
  const [selectedMarket, setSelectedMarket] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<{ kind: "company" | "adversary"; key: string; name: string } | null>(
    null,
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [reduceMotion, setReduceMotion] = useState(false);

  const filters = withPlaybackClock(session.filters);
  const view = session.view;

  useEffect(() => {
    const storedTheme = window.localStorage.getItem("observatory-theme");
    if (storedTheme === "light" || storedTheme === "dark") setTheme(storedTheme);
    setSession(readInitialSession());
    setReduceMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setHydrated(true);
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
    writeSessionUrl(session);
  }, [session, hydrated]);

  useEffect(() => {
    if (!data || !session.incidentId) return;
    setSelected(findIncident(data.incidents, session.incidentId, redirectsFromMeta(data.meta)));
  }, [data, session.incidentId]);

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
      return { markets: [], sectors: [], eventTypes: [], severities: [], controlCategories: [] };
    }
    const scoped = data.incidents.filter((incident) =>
      incidentInScope(incident, { ...EMPTY_FILTERS, region: filters.region }),
    );
    const recorded = uniqueSorted(scoped.flatMap((incident) => incident.controlCategories ?? []));
    return {
      markets: visibleMarkets(data.markets, filters).map((market) => market.code),
      sectors: uniqueSorted(scoped.flatMap((incident) => incident.sectors)),
      eventTypes: uniqueSorted(scoped.flatMap((incident) => incident.eventTypes)),
      severities: uniqueSorted(scoped.map((incident) => incident.severity || "unspecified")),
      controlCategories: [
        ...recorded,
        ...(scoped.some((incident) => !(incident.controlCategories ?? []).length)
          ? [UNCLASSIFIED_CONTROL]
          : []),
      ],
    };
  }, [data, filters.region]);

  function patchSession(patch: Partial<SessionState>) {
    setSession((current) => ({ ...current, ...patch }));
  }

  function patchFilters(patch: Partial<FilterState>) {
    setSession((current) => ({
      ...current,
      filters: withPlaybackClock({ ...current.filters, ...patch }),
    }));
  }

  function resetAllFilters() {
    setSelected(null);
    setSelectedMarket(null);
    setSelectedGroup(null);
    patchSession({
      filters: withPlaybackClock({ ...EMPTY_FILTERS }),
      incidentId: "",
    });
    toast("Filters reset");
  }

  function selectIncident(incident: Incident | null) {
    setSelected(incident);
    if (!incident) {
      setSelectedMarket(null);
      setSelectedGroup(null);
    } else {
      setSelectedMarket((current) => (current && incident.markets.includes(current) ? current : null));
      setSelectedGroup(null);
    }
    patchSession({ incidentId: incident ? incidentLookupToken(incident) : "" });
  }

  function selectListedIncident(incident: Incident) {
    setSelected(incident);
    patchSession({ incidentId: incidentLookupToken(incident) });
  }

  function selectMarket(code: string) {
    setSelected(null);
    setSelectedMarket(code);
    setSelectedGroup(null);
    patchSession({ incidentId: "" });
  }

  function selectCompany(key: string, name: string) {
    setSelected(null);
    setSelectedMarket(null);
    setSelectedGroup({ kind: "company", key, name });
    patchSession({ incidentId: "" });
  }

  function selectAdversary(key: string, name: string) {
    setSelected(null);
    setSelectedMarket(null);
    setSelectedGroup({ kind: "adversary", key, name });
    patchSession({ incidentId: "" });
  }

  function backToList() {
    setSelected(null);
    patchSession({ incidentId: "" });
  }

  function closeDrawer() {
    setSelected(null);
    setSelectedMarket(null);
    setSelectedGroup(null);
    patchSession({ incidentId: "" });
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
    const incidentId = selection.id.replace(/^incident:/, "");
    selectIncident(findIncident(data.incidents, incidentId, redirectsFromMeta(data.meta)));
  }

  if (error) {
    return (
      <main className="stage">
        <h1>Open Directory of Cyber Incidents</h1>
        <p>{error}</p>
      </main>
    );
  }

  if (!data) {
    return <HydrationSkeleton />;
  }

  const viz = { data, filters, onSelect, timeMs, playing: false };
  const shareUrl = typeof window === "undefined" ? "" : shareableUrl(session);
  const briefIncident = selected ?? incidents[0] ?? null;
  const directoryCopy =
    "Public, evidence-backed directory of real cyber incidents. Counts are published records, not attack rates.";

  return (
    <div className={`shell${reduceMotion ? " reduce-motion" : ""}`}>
      <header className="masthead">
        <div className="brand">
          <span className="reticle" aria-hidden="true" />
          <div>
            <h1 className="reveal-heading">Open Directory of Cyber Incidents</h1>
            <p>Public evidence-backed record</p>
          </div>
        </div>
        <div className="mast-actions">
          <Button type="button" variant="outline" className="mobile-only" onClick={() => setFiltersOpen((open) => !open)}>
            <Filter data-icon="inline-start" /> Filters
          </Button>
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

      <div className="workspace">
        <FilterRail
          open={filtersOpen}
          filters={filters}
          facets={facets}
          onQuery={(query) => patchFilters({ query })}
          onToggle={(key, value) => patchFilters({ [key]: toggleValue(filters[key] ?? [], value) })}
          onClear={resetAllFilters}
          resultCount={incidents.length}
        />

        <main className="stage">
          <GlobalFilters
            industries={facets.sectors}
            markets={visibleMarkets(data.markets, filters)}
            selectedIndustry={filters.sectors[0] ?? ""}
            selectedLocation={filters.markets[0] ?? ""}
            region={filters.region}
            onIndustry={(value) => patchFilters({ sectors: value ? [value] : [], industry: value ? [value] : [] })}
            onLocation={(value) => patchFilters({ markets: value ? [value] : [], location: value ? [value] : [] })}
            onRegion={(region: RegionScope) => {
              const location = filters.markets.filter((code) => regionAllowsMarket(code, region));
              const keepIncident = !selected || selected.markets.some((code) => regionAllowsMarket(code, region));
              const keepMarket = !selectedMarket || regionAllowsMarket(selectedMarket, region);
              if (!keepIncident) setSelected(null);
              if (!keepMarket) setSelectedMarket(null);
              if (!keepIncident) setSelectedGroup(null);
              setSession((current) => ({
                ...current,
                incidentId: keepIncident ? current.incidentId : "",
                filters: withPlaybackClock({ ...current.filters, region, markets: location, location }),
              }));
            }}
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

          <Tabs className="view-tabs" value={view} onValueChange={(next) => patchSession({ view: next as PresetView })}>
            <SlidingPills activeKey={view} className="view-tabs-pills">
              <TabsList variant="line" aria-label="Preset views">
                {VIEWS.map((item) => (
                  <TabsTrigger key={item.id} value={item.id}>
                    {item.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </SlidingPills>
          </Tabs>

          <div className="stage-body" key={`${view}-${filters.region}-${filters.sectors.join()}-${filters.markets.join()}`} data-empty-results={incidents.length === 0 ? "true" : "false"}>
            {view === "map" && (
              <section className="observatory-focal">
                <div className="focal-copy">
                  <p className="briefing">{directoryCopy}</p>
                  <p className="muted telemetry">
                    {incidents.length} incidents
                    {filters.sectors[0] ? ` · ${filters.sectors[0]}` : ""}
                    {filters.markets[0] ? ` · ${filters.markets[0]}` : filters.region === "jpac" ? " · JPAC" : ""}
                  </p>
                </div>
                <div className="focal-stage">
                  <GlobeView {...viz} />
                </div>
                <MapView {...viz} />
              </section>
            )}

            {view === "overview" && (
              <>
                <p className="briefing">{directoryCopy}</p>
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
                    <p className="telemetry">{data.meta.incidentCount} records exported · {formatDate(filters.from || bounds.min)} – {formatDate(filters.to || bounds.max)}</p>
                  </div>
                  <AnalyticsView {...viz} />
                </section>
              </>
            )}

            {view === "brief" && briefIncident && (
              <section className="panel brief-stage">
                <div className="panel-head">
                  <h2>{briefIncident.name}</h2>
                  <p className="telemetry">{briefIncident.incidentCode} · Incident record</p>
                </div>
                <div className="px-4 pb-4">
                  <AccountBrief
                    incident={briefIncident}
                    incidents={data.incidents}
                    shareUrl={shareUrl}
                    onSelectPeer={selectIncident}
                  />
                </div>
              </section>
            )}

            {view === "graph" && (
              <section className="panel">
                <div className="panel-head">
                  <h2>Relationship graph</h2>
                  <p>
                    {data.incidents.some((incident) => incident.actors.length)
                      ? "Actor nodes appear when a public source names an actor. The default view keeps those nodes hidden until you filter or focus an incident."
                      : "No actor attribution is present in the current export"}
                  </p>
                </div>
                <NetworkView {...viz} />
              </section>
            )}

            {view === "directory" && (
              <DirectoryView
                incidents={incidents}
                selectedIncidentId={selected?.id}
                onSelectIncident={selectIncident}
                onSelectCompany={selectCompany}
                onSelectAdversary={selectAdversary}
              />
            )}

            {view === "explorer" && (
              <section className="panel">
                <div className="panel-head">
                  <h2 className="reveal-heading">Incident explorer</h2>
                  <Badge variant="secondary" className="telemetry">
                    <RollingNumber value={incidents.length} compact /> records
                  </Badge>
                </div>
                {incidents.length === 0 && (
                  <p className="muted empty-shake" style={{ padding: "0.9rem 1.1rem" }}>
                    No incidents match the current filters.
                  </p>
                )}
                <ScrollArea className="table-wrap">
                  <table className="incident-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Incident</th>
                        <th>Location</th>
                        <th>Industry</th>
                        <th>Type</th>
                        <th>Control category</th>
                        <th>Disclosed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {incidents.map((incident) => (
                        <tr
                          key={incident.id}
                          aria-selected={selected?.id === incident.id}
                          onClick={() => selectIncident(incident)}
                        >
                          <td className="telemetry">{incident.incidentCode}</td>
                          <td>{incident.name}</td>
                          <td>{incident.markets.join(", ")}</td>
                          <td>{incident.sectors.join(", ")}</td>
                          <td>{incident.eventTypes.join(", ")}</td>
                          <td>
                            <ControlCategoryChips categories={incident.controlCategories} />
                          </td>
                          <td>{formatDate(incident.occurredAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollArea>
              </section>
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
          patchSession({ view: next });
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
              ? {
                  title: selectedGroup.name,
                  incidents:
                    selectedGroup.kind === "company"
                      ? incidentsForOrganisation(incidents, selectedGroup.key)
                      : incidentsForActor(incidents, selectedGroup.key),
                }
              : null
          }
          incidents={data.incidents}
          shareUrl={shareUrl}
          onClose={closeDrawer}
          onSelectPeer={selectIncident}
          onSelectMarketIncident={selectListedIncident}
          onBackToMarket={backToList}
        />
      )}
    </div>
  );
}
