"use client";

import { useEffect, useRef, useState } from "react";
import Graph from "graphology";
import Sigma from "sigma";
import type { GraphData } from "@/lib/types";
import { probeWebGLContext } from "@/lib/webgl";
import { NODE_COLORS, degrees, edgeVisualWeight } from "./graphModel";
import GraphCanvas2D from "./GraphCanvas2D";
import { layoutGraph, lerp } from "./layout";

type Props = {
  graph: GraphData;
  layoutGraphData?: GraphData;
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

function drawNodeHover(
  context: CanvasRenderingContext2D,
  data: { x: number; y: number; size: number; label: string | null; color: string },
  settings: { labelSize: number; labelFont: string; labelWeight: string },
) {
  const size = settings.labelSize;
  context.font = `${settings.labelWeight} ${size}px ${settings.labelFont}`;
  context.fillStyle = token("--bg-raised", "#171e1a");
  context.strokeStyle = token("--accent", "#c6a15b");
  context.lineWidth = 1;
  const padding = 3;
  if (typeof data.label === "string") {
    const textWidth = context.measureText(data.label).width;
    const boxWidth = Math.round(textWidth + 8);
    const boxHeight = Math.round(size + 2 * padding);
    const radius = Math.max(data.size, size / 2) + padding;
    const angle = Math.asin(Math.min(1, boxHeight / 2 / radius));
    const xDelta = Math.sqrt(Math.abs(radius ** 2 - (boxHeight / 2) ** 2));
    context.beginPath();
    context.moveTo(data.x + xDelta, data.y + boxHeight / 2);
    context.lineTo(data.x + radius + boxWidth, data.y + boxHeight / 2);
    context.lineTo(data.x + radius + boxWidth, data.y - boxHeight / 2);
    context.lineTo(data.x + xDelta, data.y - boxHeight / 2);
    context.arc(data.x, data.y, radius, angle, -angle);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = token("--ink", "#e7eee8");
    context.fillText(data.label, data.x + data.size + 4, data.y + size / 3);
  } else {
    context.beginPath();
    context.arc(data.x, data.y, data.size + padding, 0, Math.PI * 2);
    context.closePath();
    context.fill();
    context.stroke();
  }
}

export default function SigmaCanvas({ graph, layoutGraphData, selectedId, query, highlightIds, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<Sigma | null>(null);
  const graphRef = useRef<Graph | null>(null);
  const frameRef = useRef<number>(0);
  const [engine, setEngine] = useState<"pending" | "sigma" | "canvas">("pending");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setEngine(probeWebGLContext() ? "sigma" : "canvas");
  }, []);

  useEffect(() => {
    if (engine !== "sigma") return;
    const container = containerRef.current;
    if (!container) return;
    const model = new Graph({ multi: false, type: "undirected" });
    let renderer: Sigma;
    try {
      renderer = new Sigma(model, container, {
        allowInvalidContainer: true,
        renderEdgeLabels: false,
        labelDensity: 0.35,
        labelGridCellSize: 110,
        labelRenderedSizeThreshold: 6,
        zIndex: true,
        defaultEdgeColor: token("--line-strong", "#3d5248"),
        labelColor: { color: token("--ink", "#e7eee8") },
        labelFont: "IBM Plex Sans, sans-serif",
        defaultDrawNodeHover: drawNodeHover,
        stagePadding: 36,
      });
    } catch {
      setEngine("canvas");
      return;
    }
    renderer.on("clickNode", ({ node }) => onSelect(node));
    renderer.on("clickStage", () => onSelect(null));
    rendererRef.current = renderer;
    graphRef.current = model;
    setReady(true);
    return () => {
      cancelAnimationFrame(frameRef.current);
      renderer.kill();
      rendererRef.current = null;
      graphRef.current = null;
      setReady(false);
    };
  }, [engine, onSelect]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const model = graphRef.current;
    if (!renderer || !model) return;

    const previous = new Map<string, { x: number; y: number }>();
    model.forEachNode((id, attrs) => {
      previous.set(id, { x: Number(attrs.x) || 0, y: Number(attrs.y) || 0 });
    });

    model.clear();
    const positions = layoutGraph(layoutGraphData ?? graph);
    const degree = degrees(layoutGraphData ?? graph);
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
        size: (live ? 6 : 3.5) + Math.min(degree.get(node.id) ?? 1, 10),
        color: !matched || !live ? muted : NODE_COLORS[node.type] ?? accent,
        zIndex: selectedId === node.id ? 3 : live ? 2 : 1,
        forceLabel: ["incident", "market", "sector", "actor", "organisation", "controlCategory"].includes(node.type),
      });
    }

    for (const edge of graph.edges) {
      if (!model.hasNode(edge.source) || !model.hasNode(edge.target) || model.hasEdge(edge.source, edge.target)) continue;
      const live = highlightIds.size === 0 || (highlightIds.has(edge.source) && highlightIds.has(edge.target));
      model.addEdge(edge.source, edge.target, {
        size: live ? edgeVisualWeight(edge.weight) : 0.4,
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
  }, [engine, graph, highlightIds, layoutGraphData, query, ready, selectedId]);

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
  }, [engine, graph, ready, selectedId]);

  if (engine === "canvas") {
    return (
      <GraphCanvas2D
        graph={graph}
        layoutGraphData={layoutGraphData}
        selectedId={selectedId}
        query={query}
        highlightIds={highlightIds}
        onSelect={onSelect}
      />
    );
  }

  return <div ref={containerRef} className="graph-canvas" role="img" aria-label="Relationship graph" data-graph-engine={engine} />;
}
