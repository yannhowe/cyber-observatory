"use client";

import { useEffect, useMemo, useState } from "react";
import { Filter, Moon, Search, Sun } from "lucide-react";
import { AnalyticsView } from "@/components/charts/AnalyticsView";
import { NetworkView } from "@/components/graph/NetworkView";
import { GlobeView } from "@/components/spatial/GlobeView";
import { MapView } from "@/components/spatial/MapView";
import { loadObservatoryData } from "@/lib/data";
import { applyFilters, EMPTY_FILTERS, uniqueSorted } from "@/lib/filters";
import { formatDate, severityLabel } from "@/lib/format";
import type { FilterState, Incident, ObservatoryData, PresetView, VizSelection } from "@/lib/types";
import { CommandPalette } from "./CommandPalette";
import { DetailDrawer } from "./DetailDrawer";
import { FilterRail } from "./FilterRail";

const VIEWS: { id: PresetView; label: string }[] = [
  { id: "overview", label: "Executive Overview" },
  { id: "map", label: "Global Threat Map" },
  { id: "graph", label: "Actor & Campaign Graph" },
  { id: "explorer", label: "Incident Explorer" },
];

function toggleValue(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function ObservatoryApp() {
  const [data, setData] = useState<ObservatoryData | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<PresetView>("overview");
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const stored = window.localStorage.getItem("observatory-theme");
    if (stored === "light" || stored === "dark") setTheme(stored);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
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
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
      if (event.key === "Escape") {
        setPaletteOpen(false);
        setSelected(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const incidents = useMemo(() => (data ? applyFilters(data.incidents, filters) : []), [data, filters]);

  const facets = useMemo(() => {
    if (!data) {
      return { markets: [], sectors: [], eventTypes: [], severities: [], confidences: [] };
    }
    return {
      markets: data.markets.map((market) => market.code),
      sectors: uniqueSorted(data.incidents.flatMap((incident) => incident.sectors)),
      eventTypes: uniqueSorted(data.incidents.flatMap((incident) => incident.eventTypes)),
      severities: uniqueSorted(data.incidents.map((incident) => incident.severity || "unspecified")),
      confidences: uniqueSorted(data.incidents.map((incident) => incident.confidence || "unspecified")),
    };
  }, [data]);

  function onSelect(selection: VizSelection) {
    if (!data) return;
    if (selection.kind === "incident") {
      setSelected(data.incidents.find((incident) => incident.id === selection.id) ?? null);
      return;
    }
    if (selection.kind === "market") {
      setFilters((current) => ({ ...current, markets: [selection.id] }));
      const match = data.incidents.find((incident) => incident.markets.includes(selection.id));
      setSelected(match ?? null);
      return;
    }
    const incidentId = selection.id.replace(/^incident:/, "");
    setSelected(data.incidents.find((incident) => incident.id === incidentId) ?? null);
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
        <p>Loading the observatory record…</p>
      </main>
    );
  }

  const marketsWithRecords = new Set(incidents.flatMap((incident) => incident.markets)).size;
  const dateRange =
    incidents.length > 0
      ? `${formatDate(incidents.map((incident) => incident.occurredAt).sort()[0])} – ${formatDate(
          incidents.map((incident) => incident.occurredAt).sort().at(-1) ?? "",
        )}`
      : "no dates in filter";

  return (
    <div className="shell">
      <header className="masthead">
        <div className="brand">
          <span className="reticle" aria-hidden="true" />
          <div>
            <h1>SENA Cyber Observatory</h1>
            <p>Public disclosures · static intelligence record</p>
          </div>
        </div>
        <div className="mast-actions">
          <button type="button" className="ghost-btn mobile-only" onClick={() => setFiltersOpen((open) => !open)}>
            <Filter size={16} aria-hidden="true" /> Filters
          </button>
          <button type="button" className="ghost-btn" onClick={() => setPaletteOpen(true)}>
            <Search size={16} aria-hidden="true" />
            Search
            <kbd>⌘K</kbd>
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      <div className="workspace">
        <FilterRail
          open={filtersOpen}
          filters={filters}
          facets={facets}
          markets={data.markets}
          onQuery={(query) => setFilters((current) => ({ ...current, query }))}
          onToggle={(key, value) =>
            setFilters((current) => ({ ...current, [key]: toggleValue(current[key], value) }))
          }
          onClear={() => setFilters(EMPTY_FILTERS)}
        />

        <main className="stage">
          <nav className="view-nav" aria-label="Preset views">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="view-btn"
                aria-current={view === item.id ? "page" : undefined}
                onClick={() => setView(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {view === "overview" && (
            <>
              <p className="briefing">
                This record lists public disclosures across the observatory markets. Counts are published
                incidents, not attack rates.
              </p>
              <div className="readout">
                <div>
                  <strong>{incidents.length}</strong>
                  <span>incidents in filter</span>
                </div>
                <div>
                  <strong>{marketsWithRecords}</strong>
                  <span>markets with records</span>
                </div>
                <div>
                  <strong>{dateRange}</strong>
                  <span>disclosure span</span>
                </div>
              </div>
              <section className="panel">
                <div className="panel-head">
                  <h2>Disclosure velocity</h2>
                  <p>{data.meta.incidentCount} records exported</p>
                </div>
                <AnalyticsView data={data} filters={filters} onSelect={onSelect} />
              </section>
            </>
          )}

          {view === "map" && (
            <div className="split">
              <section className="panel">
                <div className="panel-head">
                  <h2>Globe</h2>
                  <p>Market marks</p>
                </div>
                <GlobeView data={data} filters={filters} onSelect={onSelect} />
              </section>
              <section className="panel">
                <div className="panel-head">
                  <h2>Regional map</h2>
                  <p>Covered markets</p>
                </div>
                <MapView data={data} filters={filters} onSelect={onSelect} />
              </section>
            </div>
          )}

          {view === "graph" && (
            <section className="panel">
              <div className="panel-head">
                <h2>Actor and campaign graph</h2>
                <p>No actor attribution is present in the current export</p>
              </div>
              <NetworkView data={data} filters={filters} onSelect={onSelect} />
            </section>
          )}

          {view === "explorer" && (
            <section className="panel">
              <div className="panel-head">
                <h2>Incident explorer</h2>
                <p>{incidents.length} records</p>
              </div>
              <div className="table-wrap">
              <table className="incident-table">
                <thead>
                  <tr>
                    <th>Incident</th>
                    <th>Markets</th>
                    <th>Type</th>
                    <th>Severity</th>
                    <th>Disclosed</th>
                  </tr>
                </thead>
                <tbody>
                  {incidents.map((incident) => (
                    <tr
                      key={incident.id}
                      aria-selected={selected?.id === incident.id}
                      onClick={() => setSelected(incident)}
                    >
                      <td>{incident.name}</td>
                      <td>{incident.markets.join(", ")}</td>
                      <td>{incident.eventTypes.join(", ")}</td>
                      <td>
                        <span className="sev" data-level={severityLabel(incident.severity)}>
                          <i />
                          {severityLabel(incident.severity)}
                        </span>
                      </td>
                      <td>{formatDate(incident.occurredAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </section>
          )}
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
          setView(next);
          setPaletteOpen(false);
        }}
        onIncident={(incident) => {
          setSelected(incident);
          setPaletteOpen(false);
        }}
        onClearFilters={() => {
          setFilters(EMPTY_FILTERS);
          setPaletteOpen(false);
        }}
        onToggleTheme={() => {
          setTheme((current) => (current === "dark" ? "light" : "dark"));
          setPaletteOpen(false);
        }}
      />

      {selected && <DetailDrawer incident={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
