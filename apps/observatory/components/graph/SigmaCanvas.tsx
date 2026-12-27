"use client";

import { useEffect, useRef } from "react";
import Graph from "graphology";
import Sigma from "sigma";
import type { GraphData } from "@/lib/types";
import { NODE_COLORS, degrees } from "./graphModel";
import { layoutGraph, lerp } from "./layout";

type Props = {
  graph: GraphData;
  selectedId: string | null;
  query: string;
  highlightIds: Set<string>;
  onSelect: (id: string | null) => void;
};

function token(name: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function SigmaCanvas({ graph, selectedId, query, highlightIds, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<Sigma | null>(null);
  const graphRef = useRef<Graph | null>(null);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const model = new Graph({ multi: false, type: "undirected" });
    const renderer = new Sigma(model, container, {
      allowInvalidContainer: true,
      renderEdgeLabels: false,
      labelDensity: 0.5,
      labelGridCellSize: 88,
      labelRenderedSizeThreshold: 7,
      zIndex: true,
      defaultEdgeColor: token("--line-strong", "#3d5248"),
      labelColor: { color: token("--ink", "#e7eee8") },
      labelFont: "IBM Plex Sans, sans-serif",
      stagePadding: 28,
    });
    renderer.on("clickNode", ({ node }) => onSelect(node));
    renderer.on("clickStage", () => onSelect(null));
    rendererRef.current = renderer;
    graphRef.current = model;
    return () => {
      cancelAnimationFrame(frameRef.current);
      renderer.kill();
      rendererRef.current = null;
      graphRef.current = null;
    };
  }, [onSelect]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const model = graphRef.current;
    if (!renderer || !model) return;

    const previous = new Map<string, { x: number; y: number }>();
    model.forEachNode((id, attrs) => {
      previous.set(id, { x: Number(attrs.x) || 0, y: Number(attrs.y) || 0 });
    });

    model.clear();
    const positions = layoutGraph(graph);
    const degree = degrees(graph);
    const needle = query.trim().toLowerCase();
    const muted = token("--ink-muted", "#9aaba0");
    const accent = token("--accent", "#c6a15b");

    for (const node of graph.nodes) {
      const target = positions.get(node.id) ?? { x: 0, y: 0 };
      const start = previous.get(node.id) ?? target;
      const matched = !needle || node.label.toLowerCase().includes(needle) || node.id.toLowerCase().includes(needle);
      const live = highlightIds.size === 0 || highlightIds.has(node.id);
      model.addNode(node.id, {
        label: node.label,
        x: start.x,
        y: start.y,
        targetX: target.x,
        targetY: target.y,
        size: (live ? 6 : 4) + Math.min(degree.get(node.id) ?? 1, 10),
        color: !matched || !live ? muted : NODE_COLORS[node.type] ?? accent,
        zIndex: live ? 2 : 1,
      });
    }

    for (const edge of graph.edges) {
      if (!model.hasNode(edge.source) || !model.hasNode(edge.target) || model.hasEdge(edge.source, edge.target)) continue;
      const live = highlightIds.size === 0 || (highlightIds.has(edge.source) && highlightIds.has(edge.target));
      model.addEdge(edge.source, edge.target, {
        size: live ? Math.max(0.8, Math.min(edge.weight || 1, 3.2)) : 0.4,
        color: live ? token("--line-strong", "#3d5248") : token("--line", "#2c3b33"),
      });
    }

    cancelAnimationFrame(frameRef.current);
    if (reducedMotion()) {
      model.forEachNode((id, attrs) => {
        model.setNodeAttribute(id, "x", attrs.targetX);
        model.setNodeAttribute(id, "y", attrs.targetY);
      });
      renderer.refresh();
      return;
    }

    const started = performance.now();
    const duration = 420;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - t) ** 3;
      model.forEachNode((id, attrs) => {
        const from = previous.get(id) ?? { x: Number(attrs.targetX), y: Number(attrs.targetY) };
        model.setNodeAttribute(id, "x", lerp(from.x, Number(attrs.targetX), eased));
        model.setNodeAttribute(id, "y", lerp(from.y, Number(attrs.targetY), eased));
      });
      renderer.refresh();
      if (t < 1) frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [graph, highlightIds, query]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const model = graphRef.current;
    if (!renderer || !model) return;
    model.forEachNode((node) => {
      const selected = selectedId === node;
      model.setNodeAttribute(node, "highlighted", selected);
      model.setNodeAttribute(node, "forceLabel", selected);
    });
    renderer.refresh();
  }, [graph, selectedId]);

  return <div ref={containerRef} className="graph-canvas" role="img" aria-label="Relationship graph" />;
}
