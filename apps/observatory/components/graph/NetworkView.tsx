"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/motion/SearchField";
import { SpatialSkeleton } from "@/components/motion/HydrationSkeleton";
import { formatDate } from "@/lib/format";
import { DEFAULT_GRAPH_TYPES } from "@/lib/session";
import type { GraphNode, GraphScope, VizProps } from "@/lib/types";
import { scopedIncidents } from "../charts/chartModel";
import { locationCaption } from "@/lib/region";
import { industryValues, shellClock } from "../charts/observatoryTime";
import {
  NODE_COLORS,
  NODE_TYPE_LABELS,
  buildVisibleGraph,
  egoNetwork,
  filterByNodeTypes,
  marketCode,
  mergeGraphs,
  neighborhoodIds,
  relatedIncidents,
} from "./graphModel";
import { graphScopeLabel, sliceGraphByScope } from "./graph-scope";
import "./network.css";

const SigmaCanvas = dynamic(() => import("./SigmaCanvas"), {
  ssr: false,
  loading: () => <SpatialSkeleton label="Loading relationship graph…" />,
});

export function NetworkView({
  data,
  filters,
  onSelect,
  timeMs,
  playing,
  scope: scopeProp,
  selectedNodeId,
  graphQuery,
  enabledTypes: enabledTypesProp,
  onScopeChange,
  onQueryChange,
  onTypesChange,
  onNodeFocus,
  onNodeExplore,
  onClearFocus,
  detailsOpen = false,
}: VizProps & {
  scope?: GraphScope;
  selectedNodeId?: string;
  graphQuery?: string;
  enabledTypes?: string[];
  onScopeChange?: (scope: GraphScope) => void;
  onQueryChange?: (query: string) => void;
  onTypesChange?: (types: string[]) => void;
  onNodeFocus?: (node: GraphNode | null) => void;
  onNodeExplore?: (node: GraphNode | null) => void;
  onClearFocus?: () => void;
  detailsOpen?: boolean;
}) {
  const clock = shellClock(filters, timeMs, playing);
  const incidents = useMemo(() => scopedIncidents(data.incidents, filters), [data.incidents, filters]);
  const defaultTypes = DEFAULT_GRAPH_TYPES;
  const [queryState, setQueryState] = useState("");
  const [enabledTypesState, setEnabledTypesState] = useState<string[]>(defaultTypes);
  const [selectedIdState, setSelectedIdState] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [scopeState, setScopeState] = useState<GraphScope>("focused");
  const query = graphQuery ?? queryState;
  const enabledTypes = enabledTypesProp ?? enabledTypesState;
  const selectedId = selectedNodeId !== undefined ? selectedNodeId || null : selectedIdState;
  const scope = scopeProp ?? scopeState;
  const setQuery = onQueryChange ?? setQueryState;
  const setScope = onScopeChange ?? setScopeState;
  function setEnabledTypes(next: string[] | ((current: string[]) => string[])) {
    const value = typeof next === "function" ? next(enabledTypes) : next;
    if (onTypesChange) onTypesChange(value);
    else setEnabledTypesState(value);
  }

  useEffect(() => {
    if (selectedNodeId === undefined) return;
    setFocusId(selectedNodeId || null);
    setSelectedIdState(selectedNodeId || null);
  }, [selectedNodeId]);

  const builtGraph = useMemo(() => buildVisibleGraph(data.graph, incidents), [data.graph, incidents]);

  const fullGraph = useMemo(() => filterByNodeTypes(builtGraph, enabledTypes), [builtGraph, enabledTypes]);

  const scopedGraph = useMemo(() => sliceGraphByScope(fullGraph, scope), [fullGraph, scope]);

  const relationshipGraph = useMemo(() => {
    if (!focusId) return null;
    if (builtGraph.nodes.some((node) => node.id === focusId)) return builtGraph;
    if (fullGraph.nodes.some((node) => node.id === focusId)) return fullGraph;
    return null;
  }, [builtGraph, focusId, fullGraph]);

  const displayGraph = useMemo(() => {
    if (!focusId || !relationshipGraph) return scopedGraph;
    if (scopedGraph.nodes.some((node) => node.id === focusId)) return scopedGraph;
    return mergeGraphs(scopedGraph, egoNetwork(relationshipGraph, focusId, 1));
  }, [focusId, relationshipGraph, scopedGraph]);

  const highlightIds = useMemo(() => {
    if (!focusId || !relationshipGraph) return new Set<string>();
    return neighborhoodIds(relationshipGraph, focusId);
  }, [focusId, relationshipGraph]);

  const availableTypes = useMemo(
    () => [...new Set(buildVisibleGraph(data.graph, incidents).nodes.map((node) => node.type))],
    [data.graph, incidents],
  );

  const selected = displayGraph.nodes.find((node) => node.id === selectedId) ?? null;
  const industry = industryValues(filters);
  const location = locationCaption(filters);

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

  const clearFocus = useCallback(() => {
    setFocusId(null);
    setSelectedIdState(null);
    if (onClearFocus) onClearFocus();
    else onNodeFocus?.(null);
  }, [onClearFocus, onNodeFocus]);

  const openNodeDetails = useCallback(
    (node: GraphNode) => {
      if (onNodeExplore) onNodeExplore(node);
      else openEvidence(node);
    },
    [onNodeExplore, openEvidence],
  );

  const onCanvasSelect = useCallback(
    (id: string | null) => {
      if (!id) {
        clearFocus();
        return;
      }
      const node =
        fullGraph.nodes.find((item) => item.id === id) ??
        builtGraph.nodes.find((item) => item.id === id) ??
        displayGraph.nodes.find((item) => item.id === id);
      if (!node) return;
      if (selectedId === id || focusId === id) {
        openNodeDetails(node);
        return;
      }
      if (selectedNodeId === undefined) setSelectedIdState(id);
      setFocusId(id);
      onNodeFocus?.(node);
    },
    [
      builtGraph.nodes,
      clearFocus,
      displayGraph.nodes,
      fullGraph.nodes,
      onNodeFocus,
      focusId,
      openNodeDetails,
      selectedId,
      selectedNodeId,
    ],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (document.getElementById("more-filters-drawer")) return;
      if (!selectedId && !focusId) return;
      event.preventDefault();
      clearFocus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clearFocus, focusId, selectedId]);

  return (
    <section
      className="graph-view"
      aria-label="Relationship graph"
      data-time-ms={timeMs}
      data-playing={playing ? "true" : "false"}
    >
      <div className="graph-main">
        <div className="graph-toolbar">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Find a node"
            ariaLabel="Find a node"
          />
          <Button type="button" variant="outline" size="sm" onClick={clearFocus}>
            Clear focus
          </Button>
          <div className="graph-scope-select" role="group" aria-label="Graph scope">
            {(["focused", "top100", "all"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={scope === value ? "default" : "outline"}
                aria-pressed={scope === value}
                onClick={() => {
                  setScope(value);
                  clearFocus();
                }}
              >
                {graphScopeLabel(value)}
              </Button>
            ))}
          </div>
        </div>
        <p className="graph-scope">
          Industry {industry.length ? industry.join(", ") : "all"} · Location {location} ·{" "}
          {incidents.length} incidents through {clock.playhead ? formatDate(clock.playhead) : "the full span"}
          {playing ? " · playing" : ""}
        </p>
        <div className="graph-types" role="group" aria-label="Node type filters">
          <Button
            type="button"
            size="sm"
            variant={enabledTypes.join() === defaultTypes.join() ? "default" : "outline"}
            aria-pressed={enabledTypes.join() === defaultTypes.join()}
            onClick={() => setEnabledTypes(defaultTypes)}
          >
            Default
          </Button>
          <Button
            type="button"
            size="sm"
            variant={!enabledTypes.length ? "default" : "outline"}
            aria-pressed={!enabledTypes.length}
            onClick={() => setEnabledTypes([])}
          >
            All types
          </Button>
          {availableTypes.map((type) => (
            <Button
              key={type}
              type="button"
              size="sm"
              variant={enabledTypes.includes(type) ? "default" : "outline"}
              aria-pressed={enabledTypes.includes(type)}
              onClick={() => {
                setEnabledTypes((current) => {
                  if (current.join() === defaultTypes.join()) return [type];
                  return current.includes(type) ? current.filter((item) => item !== type) : [...current, type];
                });
              }}
            >
              {NODE_TYPE_LABELS[type] ?? type}
            </Button>
          ))}
        </div>
        <div className="graph-stage">
          {selected ? (
            <div className="graph-focus-hint" role="status">
              <p>
                {detailsOpen
                  ? `Details open for ${selected.label}.`
                  : `Showing relationships for ${selected.label} — click again to open details`}
              </p>
              <div className="graph-focus-actions">
                {detailsOpen ? null : (
                  <Button type="button" size="sm" onClick={() => openNodeDetails(selected)}>
                    Open details
                  </Button>
                )}
                <Button type="button" variant="outline" size="sm" onClick={clearFocus}>
                  Clear
                </Button>
              </div>
            </div>
          ) : null}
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
        </div>
        <div className="graph-legend">
          {availableTypes.map((type) => (
            <span key={type}>
              <i className="graph-swatch" style={{ background: NODE_COLORS[type] ?? "var(--accent)" }} />
              {NODE_TYPE_LABELS[type] ?? type}
            </span>
          ))}
          <span className="graph-showing">
            Showing {displayGraph.nodes.length} of {fullGraph.nodes.length} nodes
            {` · ${displayGraph.edges.length} links`}
            {focusId ? " · relationships" : ` · ${graphScopeLabel(scope)}`}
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
            Click a node to highlight its relationships. Click the same node again to open details. The default Focused view keeps the highest-degree clusters and most recent linked incidents so labels stay readable. Top 100 and All expand the same filtered graph. Type filters still hide source, actor, technique, and CVE nodes until you turn them on. Direct category links use shared-incident counts as weight.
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
                {edge.weight > 1 ? `${edge.type} · ${edge.weight}` : edge.type}{" "}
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
  const links = graph.edges
    .filter((edge) => edge.source === node.id || edge.target === node.id)
    .sort((left, right) => right.weight - left.weight || left.type.localeCompare(right.type));
  return (
    <dl className="graph-inspect">
      <dt>Label</dt>
      <dd>{node.label}</dd>
      <dt>Type</dt>
      <dd>{NODE_TYPE_LABELS[node.type] ?? node.type}</dd>
      <dt>Direct links</dt>
      <dd>
        {links.length ? (
          <ul className="graph-list">
            {links.slice(0, 12).map((edge) => {
              const otherId = edge.source === node.id ? edge.target : edge.source;
              const other = graph.nodes.find((item) => item.id === otherId);
              return (
                <li key={`${edge.source}-${edge.target}-${edge.type}`}>
                  {edge.type}
                  {edge.weight > 1 ? ` · ${edge.weight} shared incidents` : ""}
                  {": "}
                  {other?.label ?? otherId}
                </li>
              );
            })}
          </ul>
        ) : (
          "None in the current filter."
        )}
      </dd>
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
