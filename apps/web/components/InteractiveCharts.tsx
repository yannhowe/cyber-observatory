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
    <a href={mark.href} data-member-ids={mark.members.join(",")} aria-label={`${mark.label}: ${mark.value} incidents. Open supporting records.`}>
      {children}
    </a>
  );
}

function ListEquivalent({ title, marks, zeros = true }: { title: string; marks: Mark[]; zeros?: boolean }) {
  const rows = zeros ? marks : marks.filter((mark) => mark.value > 0);
  return (
    <ol className="text-xs mt-2" aria-label={`${title} list equivalent`}>
      {rows.map((mark) => (
        <li key={mark.id}>
          <a href={mark.href}>{mark.label}: {mark.value} incidents{mark.value ? ". Open supporting records." : "."}</a>
        </li>
      ))}
      {!zeros && marks.some((mark) => mark.value === 0) && <li>Days with zero disclosures are shown on the calendar and are omitted from this list.</li>}
    </ol>
  );
}

export function InteractiveBars({ title, unit, marks }: { title: string; unit: string; marks: Mark[] }) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...marks.map((mark) => mark.value));
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart={title}>
      <figcaption className="text-sm mb-2">{title} · unit: {unit}</figcaption>
      <svg aria-label={title} viewBox={`0 0 ${Math.max(320, marks.length * 48)} 170`} className="w-full h-44">
        {marks.map((mark, index) => {
          const h = (mark.value / max) * 110;
          return (
            <MarkLink key={mark.id} mark={mark}>
              <rect x={index * 48 + 10} y={130 - h} width="28" height={Math.max(h, 2)} fill={active === mark.id ? "#f0d48a" : "#d7a441"} onMouseEnter={() => setActive(mark.id)} onFocus={() => setActive(mark.id)} />
              <text x={index * 48 + 8} y="150" fill="#d5ddd8" fontSize="9">{mark.label}</text>
            </MarkLink>
          );
        })}
      </svg>
      <ListEquivalent title={title} marks={marks} />
    </figure>
  );
}

const GEO: Record<string, { x: number; y: number }> = {
  JP: { x: 250, y: 28 }, KR: { x: 210, y: 48 },
  TW: { x: 188, y: 88 }, HK: { x: 168, y: 108 },
  VN: { x: 150, y: 128 }, KH: { x: 128, y: 148 }, TH: { x: 108, y: 132 },
  MY: { x: 118, y: 168 }, SG: { x: 128, y: 188 },
  PH: { x: 198, y: 138 }, ID: { x: 168, y: 208 },
  AU: { x: 230, y: 250 }, NZ: { x: 290, y: 278 },
};

export function InteractiveHeat({ title, marks }: { title: string; marks: Mark[] }) {
  const max = Math.max(1, ...marks.map((mark) => mark.value));
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart={title}>
      <figcaption className="text-sm mb-2">{title}</figcaption>
      <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))" }}>
        {marks.map((mark) => (
          <a key={mark.id} href={mark.href} data-member-ids={mark.members.join(",")} className="border border-line p-2 text-xs" style={{ background: `rgba(232,196,110,${0.35 + (mark.value / max) * 0.6})`, color: "#0e1412" }}>
            {mark.label}<br />{mark.value}
          </a>
        ))}
      </div>
      <ListEquivalent title={title} marks={marks} />
    </figure>
  );
}

const GEO_AREAS: Record<string, string> = {
  JP: "1 / 4", KR: "1 / 3",
  TW: "2 / 3", HK: "2 / 4", PH: "2 / 5",
  TH: "3 / 1", VN: "3 / 2", KH: "3 / 3",
  MY: "4 / 1", SG: "4 / 2", ID: "4 / 3",
  AU: "5 / 3", NZ: "5 / 5",
};

export function GeographicHeatmap({ marks }: { marks: Mark[] }) {
  const byId = Object.fromEntries(marks.map((mark) => [mark.label, mark]));
  const max = Math.max(1, ...marks.map((mark) => mark.value));
  const order = ["JP", "KR", "TW", "HK", "PH", "VN", "TH", "KH", "MY", "SG", "ID", "AU", "NZ"];
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart="Geographic heatmap">
      <figcaption className="text-sm mb-2">Geographic heatmap · disclosed incidents by market, including zero</figcaption>
      <div className="geo-map">
        {order.map((code) => {
          const mark = byId[code] || { id: code, label: code, value: 0, href: `/incidents?market=${code}`, members: [] };
          const intensity = mark.value / max;
          return (
            <a
              key={code}
              href={mark.href}
              data-member-ids={mark.members.join(",")}
              className="geo-mark"
              style={{ gridArea: GEO_AREAS[code], background: mark.value ? `rgba(232,196,110,${0.55 + intensity * 0.4})` : "#24302b", color: mark.value ? "#0e1412" : "#f4efe4" }}
            >
              <strong>{code}</strong>
              <span>{mark.value}</span>
            </a>
          );
        })}
      </div>
      <ListEquivalent title="Geographic heatmap" marks={order.map((code) => byId[code] || { id: code, label: code, value: 0, href: `/incidents?market=${code}`, members: [] })} />
    </figure>
  );
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function mondayIndex(isoDate: string) {
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return day === 0 ? 6 : day - 1;
}

export function CalendarHeatmap({ marks }: { marks: Mark[] }) {
  const max = Math.max(1, ...marks.map((mark) => mark.value));
  const months = [...new Set(marks.map((mark) => mark.label.slice(0, 7)))];
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart="Calendar heatmap">
      <figcaption className="text-sm mb-2">Calendar heatmap · disclosure day</figcaption>
      {months.map((month) => {
        const days = marks.filter((mark) => mark.label.startsWith(month));
        const pad = days[0] ? mondayIndex(days[0].label) : 0;
        return (
          <div key={month} className="mb-3">
            <p className="text-xs mb-1">{month}</p>
            <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
              {WEEKDAYS.map((day) => <div key={day} className="text-xs text-center">{day}</div>)}
              {Array.from({ length: pad }).map((_, index) => <div key={`pad-${month}-${index}`} />)}
              {days.map((mark) => (
                <a key={mark.id} href={mark.href} data-member-ids={mark.members.join(",")} className="border border-line p-1 text-xs text-center" style={{ background: mark.value ? `rgba(232,196,110,${0.55 + (mark.value / max) * 0.4})` : "#24302b", color: mark.value ? "#0e1412" : "#f4efe4" }}>
                  {mark.label.slice(8)}<br />{mark.value}
                </a>
              ))}
            </div>
          </div>
        );
      })}
      <ListEquivalent title="Calendar heatmap" marks={marks} zeros={false} />
    </figure>
  );
}

export function Treemap({ title, marks }: { title: string; marks: Mark[] }) {
  const total = Math.max(1, marks.reduce((sum, mark) => sum + mark.value, 0));
  let x = 0;
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart={title}>
      <figcaption className="text-sm mb-2">{title} · area proportional to distinct incidents</figcaption>
      <svg aria-label={title} viewBox="0 0 640 160" className="w-full h-40">
        {marks.map((mark) => {
          const width = Math.max(48, (mark.value / total) * 640);
          const node = (
            <MarkLink key={mark.id} mark={mark}>
              <rect x={x} y="8" width={Math.max(width - 4, 40)} height="144" fill="#e8c46e" stroke="#0e1412" />
              <text x={x + 8} y="36" fill="#0e1412" fontSize="12">{mark.label}</text>
              <text x={x + 8} y="56" fill="#0e1412" fontSize="12">{mark.value}</text>
            </MarkLink>
          );
          x += width;
          return node;
        })}
      </svg>
      <ListEquivalent title={title} marks={marks} />
    </figure>
  );
}

export function Sankey({ links }: { links: { id: string; from: string; mid: string; to: string; href: string; members: string[]; count: number }[] }) {
  const froms = [...new Set(links.map((link) => link.from))];
  const mids = [...new Set(links.map((link) => link.mid))];
  const tos = [...new Set(links.map((link) => link.to))];
  const yOf = (items: string[], item: string) => 30 + items.indexOf(item) * 42;
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart="Sankey">
      <figcaption className="text-sm mb-2">Sankey · vector to capability to category. Overlap is labelled. This is not a prevention rate.</figcaption>
      <div className="grid gap-2 mb-3" aria-hidden="false">
        {links.map((link) => (
          <a key={link.id} href={link.href} className="border border-line p-2 text-sm block">
            <span>{link.from}</span>
            <span aria-hidden="true"> → </span>
            <span>{link.mid}</span>
            <span aria-hidden="true"> → </span>
            <span>{link.to}</span>
            <span className="block text-xs">{link.count} labelled relationships</span>
          </a>
        ))}
      </div>
      <svg aria-label="Sankey diagram" viewBox="0 0 680 240" className="w-full h-56 hidden md:block">
        {links.map((link) => {
          const y1 = yOf(froms, link.from);
          const y2 = yOf(mids, link.mid);
          const y3 = yOf(tos, link.to);
          return (
            <a key={link.id} href={link.href} data-member-ids={link.members.join(",")} aria-label={`${link.from} to ${link.mid} to ${link.to}`}>
              <path d={`M150 ${y1} C 210 ${y1}, 210 ${y2}, 270 ${y2}`} stroke="#d7a441" strokeWidth={Math.max(4, link.count * 3)} fill="none" opacity="0.85" />
              <path d={`M390 ${y2} C 450 ${y2}, 450 ${y3}, 500 ${y3}`} stroke="#7aa38a" strokeWidth={Math.max(4, link.count * 3)} fill="none" opacity="0.85" />
            </a>
          );
        })}
        {froms.map((item) => <g key={item}><rect x="20" y={yOf(froms, item) - 12} width="120" height="24" fill="#1d2a24" /><text x="28" y={yOf(froms, item) + 4} fill="#d5ddd8" fontSize="11">{item}</text></g>)}
        {mids.map((item) => <g key={item}><rect x="270" y={yOf(mids, item) - 12} width="120" height="24" fill="#1d2a24" /><text x="278" y={yOf(mids, item) + 4} fill="#d5ddd8" fontSize="11">{item}</text></g>)}
        {tos.map((item) => <g key={item}><rect x="500" y={yOf(tos, item) - 12} width="160" height="24" fill="#1d2a24" /><text x="508" y={yOf(tos, item) + 4} fill="#d5ddd8" fontSize="11">{item}</text></g>)}
      </svg>
      <ol className="text-xs" aria-label="Sankey list equivalent">
        {links.map((link) => <li key={link.id}><a href={link.href}>{link.from} → {link.mid} → {link.to}. {link.count} labelled relationships. Open supporting records.</a></li>)}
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
  edges: { id: string; from: string; to: string; fromId: string; toId: string; relation: string; href: string }[];
}) {
  const [expand, setExpand] = useState(8);
  const visible = useMemo(() => nodes.slice(0, expand), [nodes, expand]);
  const pos = Object.fromEntries(visible.map((node, index) => [node.id, { x: 80 + (index % 4) * 150, y: 50 + Math.floor(index / 4) * 90 }]));
  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart="Knowledge graph">
      <figcaption className="text-sm mb-2">Knowledge graph · expansion bounded to {expand} nodes</figcaption>
      <svg aria-label="Knowledge graph" viewBox="0 0 640 240" className="w-full h-56">
        {edges.map((edge) => {
          const from = pos[edge.fromId];
          const to = pos[edge.toId];
          if (!from || !to) return null;
          return <line key={edge.id} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#d7a441" strokeWidth="2" />;
        })}
        {visible.map((node) => (
          <a key={node.id} href={`/threats?expand=${node.slug}`}>
            <circle cx={pos[node.id].x} cy={pos[node.id].y} r="16" fill="#d7a441" />
            <text x={pos[node.id].x - 28} y={pos[node.id].y + 32} fill="#d5ddd8" fontSize="11">{node.name}</text>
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
