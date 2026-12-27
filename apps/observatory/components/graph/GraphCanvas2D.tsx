"use client";

import { useEffect, useRef } from "react";
import type { GraphData } from "@/lib/types";
import { NODE_COLORS, degrees, edgeVisualWeight } from "./graphModel";
import { layoutGraph } from "./layout";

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

export default function GraphCanvas2D({ graph, layoutGraphData, selectedId, query, highlightIds, onSelect }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const previousLayout = useRef<Map<string, { x: number; y: number }>>(new Map());

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const positionsFor = () => layoutGraph(layoutGraphData ?? graph);

    const draw = () => {
      const width = host.clientWidth || 640;
      const height = host.clientHeight || 360;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(width * ratio));
      canvas.height = Math.max(1, Math.floor(height * ratio));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      const positions = positionsFor();
      previousLayout.current = positions;
      const degree = degrees(layoutGraphData ?? graph);
      const needle = query.trim().toLowerCase();
      const muted = token("--ink-muted", "#9aaba0");
      const accent = token("--accent", "#c6a15b");
      const line = token("--line-strong", "#3d5248");
      const dimLine = token("--line", "#2c3b33");
      const scale = Math.min(width, height) * 0.38;
      const cx = width / 2;
      const cy = height / 2;

      const placed = new Map<string, { x: number; y: number; size: number; color: string; label: string }>();
      for (const node of graph.nodes) {
        const layout = positions.get(node.id) ?? { x: 0, y: 0 };
        const matched = !needle || node.label.toLowerCase().includes(needle) || node.id.toLowerCase().includes(needle);
        const live = highlightIds.size === 0 || highlightIds.has(node.id);
        placed.set(node.id, {
          x: cx + layout.x * scale,
          y: cy + layout.y * scale,
          size: (live ? 6 : 3.5) + Math.min(degree.get(node.id) ?? 1, 10),
          color: !matched || !live ? muted : NODE_COLORS[node.type] ?? accent,
          label: node.label,
        });
      }

      for (const edge of graph.edges) {
        const source = placed.get(edge.source);
        const target = placed.get(edge.target);
        if (!source || !target) continue;
        const live = highlightIds.size === 0 || (highlightIds.has(edge.source) && highlightIds.has(edge.target));
        context.strokeStyle = live ? line : dimLine;
        context.lineWidth = live ? edgeVisualWeight(edge.weight) : 0.5;
        context.beginPath();
        context.moveTo(source.x, source.y);
        context.lineTo(target.x, target.y);
        context.stroke();
      }

      context.font = "12px IBM Plex Sans, sans-serif";
      context.textBaseline = "middle";
      for (const node of graph.nodes) {
        const point = placed.get(node.id);
        if (!point) continue;
        context.beginPath();
        context.arc(point.x, point.y, point.size, 0, Math.PI * 2);
        context.fillStyle = point.color;
        context.fill();
        if (selectedId === node.id) {
          context.strokeStyle = accent;
          context.lineWidth = 2;
          context.stroke();
        }
        if (["incident", "market", "sector", "actor", "organisation", "controlCategory"].includes(node.type) || selectedId === node.id) {
          context.fillStyle = token("--ink", "#e7eee8");
          context.fillText(point.label, point.x + point.size + 4, point.y);
        }
      }
    };

    draw();
    const observer = new ResizeObserver(() => draw());
    observer.observe(host);

    const onClick = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const positions = previousLayout.current.size ? previousLayout.current : positionsFor();
      const width = host.clientWidth || 640;
      const height = host.clientHeight || 360;
      const scale = Math.min(width, height) * 0.38;
      const cx = width / 2;
      const cy = height / 2;
      let nearest: { id: string; dist: number } | null = null;
      for (const node of graph.nodes) {
        const layout = positions.get(node.id) ?? { x: 0, y: 0 };
        const dx = cx + layout.x * scale - x;
        const dy = cy + layout.y * scale - y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 14 && (!nearest || dist < nearest.dist)) nearest = { id: node.id, dist };
      }
      onSelect(nearest?.id ?? null);
    };
    canvas.addEventListener("click", onClick);
    return () => {
      observer.disconnect();
      canvas.removeEventListener("click", onClick);
    };
  }, [graph, highlightIds, layoutGraphData, onSelect, query, selectedId]);

  return (
    <div ref={hostRef} className="graph-canvas" data-graph-engine="canvas">
      <canvas ref={canvasRef} role="img" aria-label="Relationship graph" />
    </div>
  );
}
