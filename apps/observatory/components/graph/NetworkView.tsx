"use client";

import dynamic from "next/dynamic";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDate } from "@/lib/format";
import type { GraphNode, VizProps } from "@/lib/types";
import { scopedIncidents } from "../charts/chartModel";
import {
  inTimeWindow,
  industryValues,
  locationValues,
  readStoredTime,
  subscribeTime,
  timeFromFilters,
  writeTime,
  type TimeWindow,
} from "../charts/observatoryTime";
import {
  NODE_COLORS,
  NODE_TYPE_LABELS,
  buildVisibleGraph,
  egoNetwork,
  filterByNodeTypes,
  marketCode,
  relatedIncidents,
} from "./graphModel";
import "./network.css";

const SigmaCanvas = dynamic(() => import("./SigmaCanvas"), {
  ssr: false,
  loading: () => <p className="graph-empty">Loading relationship graph…</p>,
});

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function NetworkView({ data, filters, onSelect }: VizProps) {
  const incidents = useMemo(() => scopedIncidents(data.incidents, filters), [data.incidents, filters]);
  const dates = useMemo(
    () => [...new Set(incidents.map((incident) => incident.occurredAt).filter(Boolean))].sort(),
    [incidents],
  );
  const [query, setQuery] = useState("");
  const [enabledTypes, setEnabledTypes] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [time, setTime] = useState<TimeWindow>(() => ({ ...readStoredTime(), ...timeFromFilters(filters) }));

  useEffect(() => subscribeTime(setTime), []);
  useEffect(() => {
    const fromShell = timeFromFilters(filters);
    if (fromShell.date || fromShell.from || fromShell.to) {
      setTime((current) => ({ ...current, ...fromShell }));
    }
  }, [filters]);

  const windowed = useMemo(
    () => incidents.filter((incident) => inTimeWindow(incident.occurredAt, time)),
    [incidents, time],
  );

  const fullGraph = useMemo(() => {
    const built = buildVisibleGraph(data.graph, incidents);
    return filterByNodeTypes(built, enabledTypes);
  }, [data.graph, enabledTypes, incidents]);

  const displayGraph = useMemo(() => {
    if (!focusId || !fullGraph.nodes.some((node) => node.id === focusId)) return fullGraph;
    return egoNetwork(fullGraph, focusId, 1);
  }, [focusId, fullGraph]);

  const highlightIds = useMemo(() => {
    if (!time.date && !time.from && !time.to) return new Set<string>();
    const liveIncidents = new Set(windowed.map((incident) => `incident:${incident.id}`));
    const ids = new Set<string>(liveIncidents);
    for (const edge of fullGraph.edges) {
      if (liveIncidents.has(edge.source)) ids.add(edge.target);
      if (liveIncidents.has(edge.target)) ids.add(edge.source);
    }
    return ids;
  }, [fullGraph.edges, time.date, time.from, time.to, windowed]);

  const availableTypes = useMemo(
    () => [...new Set(buildVisibleGraph(data.graph, incidents).nodes.map((node) => node.type))],
    [data.graph, incidents],
  );

  const selected = displayGraph.nodes.find((node) => node.id === selectedId) ?? null;
  const industry = industryValues(filters);
  const location = locationValues(filters);

  const openEvidence = useCallback(
    (node: GraphNode) => {
      const code = marketCode(node);
      if (code) {
        onSelect({ kind: "market", id: code });
        return;
      }
      if (node.type === "incident") {
        onSelect({ kind: "incident", id: node.id.replace(/^incident:/, "") });
        return;
      }
      const related = relatedIncidents(node, incidents, fullGraph);
      if (related[0]) onSelect({ kind: "incident", id: related[0].id });
      else onSelect({ kind: "node", id: node.id });
    },
    [fullGraph, incidents, onSelect],
  );

  const onCanvasSelect = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (!id) return;
      const node = fullGraph.nodes.find((item) => item.id === id);
      if (!node) return;
      setFocusId(id);
      openEvidence(node);
    },
    [fullGraph.nodes, openEvidence],
  );

  const setDateIndex = (index: number) => {
    const date = dates[index] ?? "";
    const next = { ...time, date, to: date, playing: false };
    setTime(next);
    writeTime(next);
  };

  useEffect(() => {
    if (!time.playing || reducedMotion() || dates.length < 2) return;
    const timer = window.setInterval(() => {
      setTime((current) => {
        const index = Math.max(0, dates.indexOf(current.date || dates[0]));
        const nextDate = dates[Math.min(dates.length - 1, index + 1)];
        const next = { ...current, date: nextDate, to: nextDate, playing: nextDate !== dates.at(-1) };
        writeTime(next);
        return next;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [dates, time.playing]);

  const dateIndex = Math.max(0, dates.indexOf(time.date || dates.at(-1) || ""));

  return (
    <section className="graph-view" aria-label="Relationship graph">
      <div className="graph-main">
        <div className="graph-toolbar">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a node"
            aria-label="Find a node"
          />
          <button type="button" className="chip" onClick={() => { setFocusId(null); setSelectedId(null); }}>
            Clear focus
          </button>
        </div>
        <p className="graph-scope">
          Industry {industry.length ? industry.join(", ") : "all"} · Location {location.length ? location.join(", ") : "all"} ·{" "}
          {windowed.length} incidents through {time.date ? formatDate(time.date) : "the full span"}
        </p>
        <div className="graph-types" role="group" aria-label="Node type filters">
          <button
            type="button"
            className="chip"
            aria-pressed={!enabledTypes.length}
            onClick={() => setEnabledTypes([])}
          >
            All types
          </button>
          {availableTypes.map((type) => (
            <button
              key={type}
              type="button"
              className="chip"
              aria-pressed={enabledTypes.includes(type)}
              onClick={() => {
                setEnabledTypes((current) =>
                  current.includes(type) ? current.filter((item) => item !== type) : [...current, type],
                );
              }}
            >
              {NODE_TYPE_LABELS[type] ?? type}
            </button>
          ))}
        </div>
        {dates.length > 0 && (
          <div className="graph-toolbar">
            <button
              type="button"
              className="icon-btn"
              aria-label={time.playing ? "Pause timeline" : "Play timeline"}
              onClick={() => {
                const next = { ...time, playing: !time.playing, date: time.date || dates[0], to: time.date || dates[0] };
                setTime(next);
                writeTime(next);
              }}
            >
              {time.playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(dates.length - 1, 0)}
              value={dateIndex}
              aria-label="Time window"
              onChange={(event) => setDateIndex(Number(event.target.value))}
            />
            <span className="muted">{formatDate(dates[dateIndex] ?? "")}</span>
            <button
              type="button"
              className="chip"
              onClick={() => {
                const next = { date: "", from: "", to: "", playing: false };
                setTime(next);
                writeTime(next);
              }}
            >
              <RotateCcw size={13} aria-hidden="true" /> Full span
            </button>
          </div>
        )}
        {displayGraph.nodes.length ? (
          <SigmaCanvas
            graph={displayGraph}
            selectedId={selectedId}
            query={query}
            highlightIds={highlightIds}
            onSelect={onCanvasSelect}
          />
        ) : (
          <p className="graph-empty">No documented relationships match the current industry, location, or time window.</p>
        )}
        <div className="graph-legend">
          {availableTypes.map((type) => (
            <span key={type}>
              <i className="graph-swatch" style={{ background: NODE_COLORS[type] ?? "var(--accent)" }} />
              {NODE_TYPE_LABELS[type] ?? type}
            </span>
          ))}
          <span>
            {displayGraph.nodes.length} nodes · {displayGraph.edges.length} links
            {focusId ? " · ego network" : ""}
          </span>
        </div>
      </div>
      <aside className="graph-side">
        <h3>Inspection</h3>
        {selected ? (
          <NodeInspection
            node={selected}
            incidents={incidents}
            graph={fullGraph}
            onOpen={(incidentId) => onSelect({ kind: "incident", id: incidentId })}
          />
        ) : (
          <p className="muted">
            Select a node to focus its neighbourhood. Sector, actor, and campaign nodes open the evidence drawer for a linked incident. Actor and technique nodes appear only when the export records them.
          </p>
        )}
        <h3>List equivalent</h3>
        <ol className="graph-list">
          {displayGraph.edges.slice(0, 60).map((edge) => {
            const source = displayGraph.nodes.find((node) => node.id === edge.source);
            const target = displayGraph.nodes.find((node) => node.id === edge.target);
            return (
              <li key={`${edge.source}-${edge.target}-${edge.type}`}>
                <button type="button" onClick={() => onCanvasSelect(edge.source)}>
                  {source?.label ?? edge.source}
                </button>{" "}
                {edge.type}{" "}
                <button type="button" onClick={() => onCanvasSelect(edge.target)}>
                  {target?.label ?? edge.target}
                </button>
              </li>
            );
          })}
        </ol>
      </aside>
    </section>
  );
}

function NodeInspection({
  node,
  incidents,
  graph,
  onOpen,
}: {
  node: GraphNode;
  incidents: VizProps["data"]["incidents"];
  graph: ReturnType<typeof buildVisibleGraph>;
  onOpen: (id: string) => void;
}) {
  const related = relatedIncidents(node, incidents, graph);
  return (
    <dl className="graph-inspect">
      <dt>Label</dt>
      <dd>{node.label}</dd>
      <dt>Type</dt>
      <dd>{NODE_TYPE_LABELS[node.type] ?? node.type}</dd>
      <dt>Linked incidents</dt>
      <dd>
        {related.length ? (
          <ul className="graph-list">
            {related.map((incident) => (
              <li key={incident.id}>
                <button type="button" onClick={() => onOpen(incident.id)}>
                  {incident.name}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          "None in the current filter."
        )}
      </dd>
    </dl>
  );
}
