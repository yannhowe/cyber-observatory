"use client";

import { useMemo, useState } from "react";
import type { StackedSeries } from "@/lib/stacked";

const COLORS = ["#d7a441", "#6f9a82", "#7d8fb3", "#d0893b", "#d06a52", "#8b7bb8", "#4f8f9a", "#b08968", "#8ea0ad"];

export function StackedMonthlyChart({
  country,
  industry,
  hrefFor,
}: {
  country: StackedSeries;
  industry: StackedSeries;
  hrefFor: Record<string, string>;
}) {
  const [mode, setMode] = useState<"country" | "industry">("country");
  const series = mode === "country" ? country : industry;
  const totals = series.months.map((_, index) =>
    series.categories.reduce((sum, category) => sum + (series.values[category]?.[index] ?? 0), 0),
  );
  const max = Math.max(1, ...totals);
  const width = Math.max(320, series.months.length * 36);
  const height = 220;
  const plotTop = 16;
  const plotBottom = 168;
  const plotHeight = plotBottom - plotTop;

  const bars = useMemo(() => {
    return series.months.map((month, index) => {
      let y = plotBottom;
      const stacks = series.categories.map((category, categoryIndex) => {
        const value = series.values[category]?.[index] ?? 0;
        const h = (value / max) * plotHeight;
        y -= h;
        return { category, value, y, h, color: COLORS[categoryIndex % COLORS.length], slugs: series.members[category]?.[index] ?? [] };
      });
      return { month, stacks, total: totals[index] };
    });
  }, [max, series, totals]);

  return (
    <figure className="border border-line bg-panel p-3 mb-4" data-chart="Monthly incidents">
      <figcaption className="text-sm mb-2">Monthly incidents · unit: incidents</figcaption>
      <div className="flex flex-wrap gap-2 mb-3" role="tablist" aria-label="Stacked chart grouping">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "country"}
          className={`border px-3 py-1 text-sm ${mode === "country" ? "border-amber" : "border-line"}`}
          onClick={() => setMode("country")}
        >
          Stacked by Country
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "industry"}
          className={`border px-3 py-1 text-sm ${mode === "industry" ? "border-amber" : "border-line"}`}
          onClick={() => setMode("industry")}
        >
          Stacked by Industry
        </button>
      </div>
      {totals.some((value) => value > 0) ? (
        <svg aria-label={`Monthly incidents stacked by ${mode}`} viewBox={`0 0 ${width} ${height}`} className="w-full h-56">
          {bars.map((bar, index) => (
            <g key={bar.month}>
              {bar.stacks.map((stack) =>
                stack.value ? (
                  <a key={`${bar.month}-${stack.category}`} href={hrefFor[stack.slugs[0]] || "/incidents"} data-member-ids={stack.slugs.join(",")}>
                    <rect x={index * 36 + 8} y={stack.y} width="22" height={Math.max(stack.h, 1)} fill={stack.color}>
                      <title>{`${bar.month} · ${stack.category}: ${stack.value}`}</title>
                    </rect>
                  </a>
                ) : null,
              )}
              <text x={index * 36 + 6} y="188" fill="#d5ddd8" fontSize="8">{bar.month.slice(2)}</text>
            </g>
          ))}
        </svg>
      ) : (
        <p className="text-sm">No dated incidents in the current scope.</p>
      )}
      <ul className="flex flex-wrap gap-2 text-xs mt-2" aria-label="Chart legend">
        {series.categories.map((category, index) => (
          <li key={category} className="flex items-center gap-1">
            <span className="inline-block w-2 h-2" style={{ background: COLORS[index % COLORS.length] }} />
            {category}
          </li>
        ))}
      </ul>
      <ol className="text-xs mt-2" aria-label="Monthly incidents list equivalent">
        {series.months.map((month, index) => (
          totals[index] ? <li key={month}>{month}: {totals[index]} incidents</li> : null
        ))}
      </ol>
    </figure>
  );
}
