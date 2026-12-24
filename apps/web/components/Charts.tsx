type Point = { label: string; value: number; href: string };

export function BarChart({ title, unit, points }: { title: string; unit: string; points: Point[] }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <figure className="border border-line bg-panel p-3 mb-4">
      <figcaption className="text-sm mb-2">{title} · unit: {unit}</figcaption>
      <svg role="img" aria-label={title} viewBox={`0 0 ${Math.max(320, points.length * 36)} 160`} className="w-full h-40">
        {points.map((point, index) => {
          const h = (point.value / max) * 110;
          return (
            <a key={point.label} href={point.href}>
              <rect x={index * 36 + 8} y={130 - h} width="24" height={h} fill="#d7a441" />
              <text x={index * 36 + 8} y="148" fill="#d5ddd8" fontSize="9">{point.label}</text>
            </a>
          );
        })}
      </svg>
      <ul className="text-xs mt-2">
        {points.map((point) => (
          <li key={point.label}><a href={point.href}>{point.label}: {point.value} {unit}</a></li>
        ))}
      </ul>
    </figure>
  );
}

export function HeatGrid({ title, cells }: { title: string; cells: { label: string; value: number; href: string }[] }) {
  return (
    <figure className="border border-line bg-panel p-3 mb-4">
      <figcaption className="text-sm mb-2">{title}</figcaption>
      <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))" }}>
        {cells.map((cell) => (
          <a key={cell.label} href={cell.href} className="border border-line p-2 text-xs" style={{ background: `rgba(215,164,65,${Math.min(0.85, cell.value / 4)})` }}>
            {cell.label}<br />{cell.value}
          </a>
        ))}
      </div>
    </figure>
  );
}

export function Scatter({ points }: { points: { id: string; x: number; y: number; kev: boolean; href: string }[] }) {
  return (
    <figure className="border border-line bg-panel p-3 mb-4">
      <figcaption className="text-sm mb-2">CVSS versus EPSS · KEV marked</figcaption>
      <svg role="img" aria-label="CVSS versus EPSS scatter" viewBox="0 0 320 180" className="w-full h-48">
        <text x="8" y="16" fill="#d5ddd8" fontSize="10">EPSS</text>
        <text x="250" y="172" fill="#d5ddd8" fontSize="10">CVSS</text>
        {points.map((point) => (
          <a key={point.id} href={point.href}>
            <circle cx={20 + point.x * 28} cy={160 - point.y * 140} r={point.kev ? 6 : 4} fill={point.kev ? "#e4c27a" : "#7aa38a"} />
          </a>
        ))}
      </svg>
      <ul className="text-xs">{points.map((p) => <li key={p.id}><a href={p.href}>{p.id} CVSS {p.x} EPSS {p.y}{p.kev ? " KEV" : ""}</a></li>)}</ul>
    </figure>
  );
}
