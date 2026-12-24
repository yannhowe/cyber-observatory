"use client";

import { useMemo, useState, type ReactNode } from "react";

export type Mark = {
  id: string;
  label: string;
  value: number;
  href: string;
  members: string[];
};

function MarkLink({ mark, children }: { mark: Mark; children: ReactNode }) {
  return (
    <a href={mark.href} data-member-ids={mark.members.join(",")} aria-label={`${mark.label}: ${mark.value}. Open supporting records.`}>
      {children}
    </a>
  );
}

export function InteractiveBars({ title, unit, marks }: { title: string; unit: string; marks: Mark[] }) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...marks.map((mark) => mark.value));
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart={title}>
      <figcaption className="text-sm mb-2">{title} · unit: {unit}</figcaption>
      <svg aria-label={title} viewBox={`0 0 ${Math.max(320, marks.length * 42)} 170`} className="w-full h-44">
        {marks.map((mark, index) => {
          const h = (mark.value / max) * 110;
          return (
            <MarkLink key={mark.id} mark={mark}>
              <rect
                x={index * 42 + 10}
                y={130 - h}
                width="26"
                height={h}
                fill={active === mark.id ? "#f0d48a" : "#d7a441"}
                onMouseEnter={() => setActive(mark.id)}
              />
              <text x={index * 42 + 8} y="150" fill="#d5ddd8" fontSize="9">{mark.label}</text>
            </MarkLink>
          );
        })}
      </svg>
      <ol className="text-xs mt-2" aria-label={`${title} list equivalent`}>
        {marks.map((mark) => (
          <li key={mark.id}><a href={mark.href}>{mark.label}: {mark.value} {unit}. Records: {mark.members.join(", ") || "none"}</a></li>
        ))}
      </ol>
    </figure>
  );
}

export function InteractiveHeat({ title, marks }: { title: string; marks: Mark[] }) {
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart={title}>
      <figcaption className="text-sm mb-2">{title}</figcaption>
      <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))" }}>
        {marks.map((mark) => (
          <a
            key={mark.id}
            href={mark.href}
            data-member-ids={mark.members.join(",")}
            className="border border-line p-2 text-xs text-ink"
            style={{ background: `rgba(232,196,110,${Math.min(0.95, 0.45 + mark.value / 5)})`, color: "#0e1412" }}
          >
            {mark.label}<br />{mark.value}
          </a>
        ))}
      </div>
      <ol className="text-xs mt-2" aria-label={`${title} list equivalent`}>
        {marks.map((mark) => <li key={mark.id}><a href={mark.href}>{mark.label}: {mark.value}. Records: {mark.members.join(", ") || "none"}</a></li>)}
      </ol>
    </figure>
  );
}

export function Treemap({ title, marks }: { title: string; marks: Mark[] }) {
  const total = Math.max(1, marks.reduce((sum, mark) => sum + mark.value, 0));
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart={title}>
      <figcaption className="text-sm mb-2">{title} · area proportional to distinct incidents</figcaption>
      <div className="flex flex-wrap gap-1 min-h-28">
        {marks.map((mark) => (
          <a
            key={mark.id}
            href={mark.href}
            data-member-ids={mark.members.join(",")}
            className="border border-line p-2 text-xs"
            style={{ flexGrow: mark.value, flexBasis: `${Math.max(18, (mark.value / total) * 100)}%`, background: "#e8c46e", color: "#0e1412" }}
          >
            {mark.label}<br />{mark.value}
          </a>
        ))}
      </div>
      <ol className="text-xs mt-2" aria-label={`${title} list equivalent`}>
        {marks.map((mark) => <li key={mark.id}><a href={mark.href}>{mark.label}: {mark.value}</a></li>)}
      </ol>
    </figure>
  );
}

export function Sankey({ links }: { links: { id: string; from: string; mid: string; to: string; href: string; members: string[]; count: number }[] }) {
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart="Sankey">
      <figcaption className="text-sm mb-2">Vector to capability to category. Overlap is labelled. This is not a prevention rate.</figcaption>
      <svg aria-label="Sankey" viewBox="0 0 680 220" className="w-full h-52">
        {links.map((link, index) => {
          const y = 24 + index * 36;
          return (
            <a key={link.id} href={link.href} data-member-ids={link.members.join(",")}>
              <text x="8" y={y} fill="#d5ddd8" fontSize="12">{link.from}</text>
              <text x="200" y={y} fill="#d5ddd8" fontSize="12">{link.mid}</text>
              <text x="430" y={y} fill="#d5ddd8" fontSize="12">{link.to} · {link.count}</text>
              <path d={`M120 ${y - 4} C 160 ${y - 4}, 160 ${y - 4}, 190 ${y - 4}`} stroke="#d7a441" fill="none" strokeWidth={Math.max(2, link.count * 2)} />
              <path d={`M360 ${y - 4} C 390 ${y - 4}, 390 ${y - 4}, 420 ${y - 4}`} stroke="#d7a441" fill="none" strokeWidth={Math.max(2, link.count * 2)} />
            </a>
          );
        })}
      </svg>
      <ol className="text-xs" aria-label="Sankey list equivalent">
        {links.map((link) => <li key={link.id}><a href={link.href}>{link.from} → {link.mid} → {link.to}. {link.count} labelled relationship. Records: {link.members.join(", ")}</a></li>)}
      </ol>
    </figure>
  );
}

export function ScatterPlot({ points }: { points: { id: string; x: number; y: number; kev: boolean; href: string }[] }) {
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart="CVSS versus EPSS">
      <figcaption className="text-sm mb-2">CVSS versus EPSS · KEV marked · axes labelled</figcaption>
      <svg aria-label="CVSS versus EPSS scatter" viewBox="0 0 340 200" className="w-full h-52">
        <text x="8" y="16" fill="#d5ddd8" fontSize="10">EPSS probability</text>
        <text x="230" y="192" fill="#d5ddd8" fontSize="10">CVSS score</text>
        {points.map((point) => (
          <a key={point.id} href={point.href} aria-label={`${point.id} CVSS ${point.x} EPSS ${point.y}`}>
            <circle cx={30 + point.x * 28} cy={170 - point.y * 140} r={point.kev ? 7 : 4} fill={point.kev ? "#e4c27a" : "#7aa38a"} />
          </a>
        ))}
      </svg>
      <ol className="text-xs" aria-label="Scatter list equivalent">
        {points.map((point) => <li key={point.id}><a href={point.href}>{point.id} CVSS {point.x} EPSS {point.y}{point.kev ? " KEV" : ""}</a></li>)}
      </ol>
    </figure>
  );
}

export function KnowledgeGraph({
  nodes,
  edges,
}: {
  nodes: { id: string; slug: string; name: string; kind: string }[];
  edges: { id: string; from: string; to: string; relation: string; href: string }[];
}) {
  const [expand, setExpand] = useState(8);
  const visible = useMemo(() => nodes.slice(0, expand), [nodes, expand]);
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart="Knowledge graph">
      <figcaption className="text-sm mb-2">Knowledge graph · expansion bounded to {expand} nodes</figcaption>
      <svg aria-label="Knowledge graph" viewBox="0 0 640 240" className="w-full h-56">
        {visible.map((node, index) => (
          <a key={node.id} href={`/threats?expand=${node.slug}`}>
            <circle cx={70 + (index % 4) * 150} cy={50 + Math.floor(index / 4) * 90} r="16" fill="#d7a441" />
            <text x={40 + (index % 4) * 150} y={84 + Math.floor(index / 4) * 90} fill="#d5ddd8" fontSize="11">{node.name}</text>
          </a>
        ))}
      </svg>
      <button type="button" className="border border-amber px-2 py-1 text-xs" onClick={() => setExpand((value) => Math.min(nodes.length, value + 4))}>
        Expand graph
      </button>
      <ol className="text-xs mt-2" aria-label="Graph list equivalent">
        {edges.map((edge) => <li key={edge.id}><a href={edge.href}>{edge.from} {edge.relation} {edge.to}</a></li>)}
      </ol>
    </figure>
  );
}
