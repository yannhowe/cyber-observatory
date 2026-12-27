"use client";

import { useEffect, useMemo, useState } from "react";
import { Filter, Moon, Search, Sun } from "lucide-react";
import { AnalyticsView } from "@/components/charts/AnalyticsView";
import { NetworkView } from "@/components/graph/NetworkView";
import { GlobeView } from "@/components/spatial/GlobeView";
import { MapView } from "@/components/spatial/MapView";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { findIncident, incidentLookupToken, redirectsFromMeta } from "@/lib/codes";
import { loadObservatoryData } from "@/lib/data";
import { controlCategoryLabel, incidentControlCategories, UNCLASSIFIED_CONTROL } from "@/lib/controlCategories";
import { applyFilters, dateBounds, EMPTY_FILTERS, uniqueSorted, withPlaybackClock } from "@/lib/filters";
import { incidentInScope, regionAllowsMarket, visibleIncidentMarkets, visibleMarkets } from "@/lib/region";
import { formatDate } from "@/lib/format";
import {
  defaultSession,
  readInitialSession,
  shareableUrl,
  writeSessionUrl,
  writeStoredSession,
} from "@/lib/session";
import { addDays, clampDate, dateToMs } from "@/lib/time";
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
  const [data, setData] = useState<ObservatoryData | null>(null);
  const [error, setError] = useState("");
  const [session, setSession] = useState<SessionState>(defaultSession);
  const [hydrated, setHydrated] = useState(false);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [playing, setPlaying] = useState(false);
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

  useEffect(() => {
    if (!playing || !data) return;
    const bounds = dateBounds(data.incidents);
    const timer = window.setInterval(() => {
      setSession((current) => {
        const next = addDays(current.filters.to || bounds.min, 1);
        if (next > bounds.max) {
          setPlaying(false);
          return current;
        }
        return { ...current, filters: withPlaybackClock(current.filters, { to: next }) };
      });
    }, reduceMotion ? 1400 : 700);
    return () => window.clearInterval(timer);
  }, [playing, data, reduceMotion]);

  const incidents = useMemo(() => (data ? applyFilters(data.incidents, filters) : []), [data, filters]);
  const bounds = useMemo(() => (data ? dateBounds(data.incidents) : { min: "", max: "" }), [data]);
  const timeMs = dateToMs(filters.to || bounds.max);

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
    setPlaying(false);
    setSelected(null);
    patchSession({
      filters: withPlaybackClock({ ...EMPTY_FILTERS }),
      incidentId: "",
    });
  }

  function selectIncident(incident: Incident | null) {
    setSelected(incident);
    patchSession({ incidentId: incident ? incidentLookupToken(incident) : "" });
  }

  function onSelect(selection: VizSelection) {
    if (!data) return;
    if (selection.kind === "incident") {
      selectIncident(findIncident(data.incidents, selection.id, redirectsFromMeta(data.meta)));
      return;
    }
    if (selection.kind === "market") {
      patchFilters({ markets: [selection.id] });
      const match = applyFilters(data.incidents, { ...filters, markets: [selection.id] })[0] ?? null;
      selectIncident(match);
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
    return (
      <main className="stage">
        <p className="telemetry">Loading the incident directory…</p>
      </main>
    );
  }

  const viz = { data, filters, onSelect, timeMs, playing };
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
            <h1>Open Directory of Cyber Incidents</h1>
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
              if (!keepIncident) setSelected(null);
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
            value={filters.to || bounds.max}
            playing={playing}
            onChange={(to) => {
              setPlaying(false);
              patchFilters({
                to: clampDate(to, bounds.min, bounds.max),
                asOf: clampDate(to, bounds.min, bounds.max),
                playbackDate: clampDate(to, bounds.min, bounds.max),
              });
            }}
            onTogglePlay={() => {
              setPlaying((current) => {
                if (!current && (filters.to || bounds.max) >= bounds.max) {
                  patchFilters({
                    to: bounds.min,
                    asOf: bounds.min,
                    playbackDate: bounds.min,
                  });
                }
                return !current;
              });
            }}
          />

          <Tabs className="view-tabs" value={view} onValueChange={(next) => patchSession({ view: next as PresetView })}>
            <TabsList variant="line" aria-label="Preset views">
              {VIEWS.map((item) => (
                <TabsTrigger key={item.id} value={item.id}>
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="stage-body" key={`${view}-${filters.region}-${filters.sectors.join()}-${filters.markets.join()}-${filters.to}`}>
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
                <div className="readout">
                  <div>
                    <strong>{incidents.length}</strong>
                    <span>real incidents</span>
                  </div>
                  <div>
                    <strong>{new Set(incidents.flatMap((incident) => visibleIncidentMarkets(incident.markets, filters))).size}</strong>
                    <span>markets with incidents</span>
                  </div>
                  <div>
                    <strong>{new Set(incidents.flatMap((incident) => incident.sectors)).size}</strong>
                    <span>industries with incidents</span>
                  </div>
                  <div>
                    <strong>{new Set(incidents.flatMap((incident) => incident.actors)).size}</strong>
                    <span>attributed actors</span>
                  </div>
                  <div>
                    <strong>{new Set(incidents.flatMap((incident) => incident.taxonomy.map((term) => term.id))).size}</strong>
                    <span>ATT&amp;CK techniques</span>
                  </div>
                </div>
                <section className="panel">
                  <div className="panel-head">
                    <h2>Published incidents</h2>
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

            {view === "explorer" && (
              <section className="panel">
                <div className="panel-head">
                  <h2>Incident explorer</h2>
                  <Badge variant="secondary" className="telemetry">
                    {incidents.length} records
                  </Badge>
                </div>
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

      {selected && (
        <DetailDrawer
          incident={selected}
          incidents={data.incidents}
          shareUrl={shareUrl}
          onClose={() => selectIncident(null)}
          onSelectPeer={selectIncident}
        />
      )}
    </div>
  );
}
