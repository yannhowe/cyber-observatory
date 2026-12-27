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
import { loadObservatoryData } from "@/lib/data";
import { applyFilters, dateBounds, EMPTY_FILTERS, uniqueSorted, withPlaybackClock } from "@/lib/filters";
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
  Baseline,
  FilterState,
  Incident,
  ObservatoryData,
  Persona,
  PresetView,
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
  { id: "map", label: "Observatory" },
  { id: "overview", label: "Overview" },
  { id: "brief", label: "Account brief" },
  { id: "explorer", label: "Explorer" },
  { id: "graph", label: "Graph" },
];

function toggleValue(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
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
    if (!data || !hydrated) return;
    const bounds = dateBounds(data.incidents);
    setSession((current) => ({
      ...current,
      filters: withPlaybackClock(current.filters, {
        from: current.filters.from || bounds.min,
        to: current.filters.to || bounds.max,
      }),
    }));
  }, [data, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeStoredSession(session);
    writeSessionUrl(session);
  }, [session, hydrated]);

  useEffect(() => {
    if (!data || !session.incidentId) return;
    setSelected(data.incidents.find((incident) => incident.id === session.incidentId) ?? null);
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
      return { markets: [], sectors: [], eventTypes: [], severities: [] };
    }
    return {
      markets: data.markets.map((market) => market.code),
      sectors: uniqueSorted(data.incidents.flatMap((incident) => incident.sectors)),
      eventTypes: uniqueSorted(data.incidents.flatMap((incident) => incident.eventTypes)),
      severities: uniqueSorted(data.incidents.map((incident) => incident.severity || "unspecified")),
    };
  }, [data]);

  function patchSession(patch: Partial<SessionState>) {
    setSession((current) => ({ ...current, ...patch }));
  }

  function patchFilters(patch: Partial<FilterState>) {
    setSession((current) => ({
      ...current,
      filters: withPlaybackClock({ ...current.filters, ...patch }),
    }));
  }

  function selectIncident(incident: Incident | null) {
    setSelected(incident);
    patchSession({ incidentId: incident?.id ?? "" });
  }

  function onSelect(selection: VizSelection) {
    if (!data) return;
    if (selection.kind === "incident") {
      selectIncident(data.incidents.find((incident) => incident.id === selection.id) ?? null);
      return;
    }
    if (selection.kind === "market") {
      patchFilters({ markets: [selection.id] });
      const match = applyFilters(data.incidents, { ...filters, markets: [selection.id] })[0] ?? null;
      selectIncident(match);
      return;
    }
    const incidentId = selection.id.replace(/^incident:/, "");
    selectIncident(data.incidents.find((incident) => incident.id === incidentId) ?? null);
  }

  function applyPersona(persona: Persona) {
    if (persona === "cloud-se") {
      patchSession({ persona, view: "map", baseline: "peer" });
      return;
    }
    if (persona === "customer") {
      patchSession({ persona, view: "overview", baseline: "global" });
      return;
    }
    patchSession({ persona });
  }

  if (error) {
    return (
      <main className="stage">
        <h1>SENA Cyber Observatory</h1>
        <p>{error}</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="stage">
        <p className="telemetry">Loading the observatory record…</p>
      </main>
    );
  }

  const viz = { data, filters, onSelect, timeMs, playing };
  const shareUrl = typeof window === "undefined" ? "" : shareableUrl(session);
  const briefIncident = selected ?? incidents[0] ?? null;
  const personaCopy =
    session.persona === "cloud-se"
      ? "Cloud SE briefing: peer incidents, cited talking points, and a shareable filtered link."
      : session.persona === "customer"
        ? "Customer exposure: published disclosures only. Counts are records, not attack rates."
        : "Public disclosures across the observatory markets. Counts are published incidents, not attack rates.";

  return (
    <div className={`shell${reduceMotion ? " reduce-motion" : ""}`}>
      <header className="masthead">
        <div className="brand">
          <span className="reticle" aria-hidden="true" />
          <div>
            <h1>SENA Cyber Observatory</h1>
            <p>Verified public record</p>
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
          onToggle={(key, value) => patchFilters({ [key]: toggleValue(filters[key], value) })}
          onClear={() =>
            patchSession({
              filters: withPlaybackClock({ ...EMPTY_FILTERS, from: bounds.min, to: bounds.max }),
              incidentId: "",
            })
          }
        />

        <main className="stage">
          <GlobalFilters
            industries={facets.sectors}
            markets={data.markets}
            selectedIndustry={filters.sectors[0] ?? ""}
            selectedLocation={filters.markets[0] ?? ""}
            persona={session.persona}
            baseline={session.baseline}
            onIndustry={(value) => patchFilters({ sectors: value ? [value] : [], industry: value ? [value] : [] })}
            onLocation={(value) => patchFilters({ markets: value ? [value] : [], location: value ? [value] : [] })}
            onPersona={applyPersona}
            onBaseline={(baseline: Baseline) => patchSession({ baseline })}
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
                from: filters.from || bounds.min,
                asOf: clampDate(to, bounds.min, bounds.max),
                playbackDate: clampDate(to, bounds.min, bounds.max),
              });
            }}
            onTogglePlay={() => {
              setPlaying((current) => {
                if (!current && (filters.to || bounds.max) >= bounds.max) {
                  patchFilters({
                    to: bounds.min,
                    from: bounds.min,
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

          <div className="stage-body" key={`${view}-${filters.sectors.join()}-${filters.markets.join()}-${filters.to}`}>
            {view === "map" && (
              <section className="observatory-focal">
                <div className="focal-copy">
                  <p className="briefing">{personaCopy}</p>
                  <p className="muted telemetry">
                    {incidents.length} incidents · {session.baseline} baseline
                    {filters.sectors[0] ? ` · ${filters.sectors[0]}` : ""}
                    {filters.markets[0] ? ` · ${filters.markets[0]}` : ""}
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
                <p className="briefing">{personaCopy}</p>
                <div className="readout">
                  <div>
                    <strong>{incidents.length}</strong>
                    <span>real incidents</span>
                  </div>
                  <div>
                    <strong>{new Set(incidents.flatMap((incident) => incident.markets)).size}</strong>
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
                    <p className="telemetry">{data.meta.incidentCount} records exported · {formatDate(filters.from)} – {formatDate(filters.to)}</p>
                  </div>
                  <AnalyticsView {...viz} />
                </section>
              </>
            )}

            {view === "brief" && briefIncident && (
              <section className="panel brief-stage">
                <div className="panel-head">
                  <h2>{briefIncident.name}</h2>
                  <p>Account threat brief</p>
                </div>
                <div className="px-4 pb-4">
                  <AccountBrief
                    incident={briefIncident}
                    incidents={data.incidents}
                    persona={session.persona}
                    baseline={session.baseline}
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
                        <th>Incident</th>
                        <th>Location</th>
                        <th>Industry</th>
                        <th>Type</th>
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
                          <td>{incident.name}</td>
                          <td>{incident.markets.join(", ")}</td>
                          <td>{incident.sectors.join(", ")}</td>
                          <td>{incident.eventTypes.join(", ")}</td>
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
        incidents={data.incidents}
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
          patchSession({
            filters: withPlaybackClock({ ...EMPTY_FILTERS, from: bounds.min, to: bounds.max }),
            incidentId: "",
          });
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
          persona={session.persona}
          baseline={session.baseline}
          shareUrl={shareUrl}
          onClose={() => selectIncident(null)}
          onSelectPeer={selectIncident}
        />
      )}
    </div>
  );
}
