"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dateBounds } from "@/lib/filters";
import { formatDate } from "@/lib/format";
import type { VizProps } from "@/lib/types";
import {
  countBy,
  hasTechniqueData,
  monthlyStacked,
  scopedCountryIncidents,
  scopedIncidents,
  sectorTechniqueHeatmap,
  topMarks,
  uniqueCount,
  type CountMark,
  type StackMode,
  type StackedSeries,
} from "./chartModel";
import { locationCaption, visibleIncidentMarkets } from "@/lib/region";
import { industryValues, shellClock } from "./observatoryTime";
import "./analytics.css";

const EChart = dynamic(() => import("./EChart"), {
  ssr: false,
  loading: () => <p className="chart-empty">Loading chart…</p>,
});

const STACK_COLORS = ["#c9a45a", "#6f9a82", "#7d8fb3", "#d0893b", "#d06a52", "#8b7bb8", "#4f8f9a", "#b08968", "#8ea0ad"];

function token(name: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function axis() {
  return {
    axisLine: { lineStyle: { color: token("--line", "#2c3b33") } },
    axisLabel: { color: token("--ink-muted", "#9aaba0") },
    splitLine: { lineStyle: { color: token("--line", "#2c3b33") } },
  };
}

export function AnalyticsView({ data, filters, onSelect, timeMs, playing }: VizProps) {
  const clock = shellClock(filters, timeMs, playing);
  const peer = useMemo(() => scopedIncidents(data.incidents, filters), [data.incidents, filters]);
  const countryPeer = useMemo(() => scopedCountryIncidents(data.incidents, filters), [data.incidents, filters]);
  const [stackMode, setStackMode] = useState<StackMode>("country");
  const [brush, setBrush] = useState<string[] | null>(null);

  const windowedPeer = useMemo(
    () => peer.filter((incident) => !brush || brush.includes(incident.id)),
    [brush, peer],
  );
  const windowedCountryPeer = useMemo(
    () => countryPeer.filter((incident) => !brush || brush.includes(incident.id)),
    [brush, countryPeer],
  );

  const stacked = useMemo(
    () =>
      monthlyStacked(stackMode === "country" ? windowedCountryPeer : windowedPeer, stackMode, {
        from: clock.from,
        to: clock.playhead || clock.to,
      }),
    [clock.from, clock.playhead, clock.to, stackMode, windowedCountryPeer, windowedPeer],
  );
  const countries = useMemo(() => countBy(windowedCountryPeer, (incident) => incident.markets), [windowedCountryPeer]);
  const industries = useMemo(() => countBy(windowedPeer, (incident) => incident.sectors), [windowedPeer]);
  const attackTypes = useMemo(() => countBy(windowedPeer, (incident) => incident.eventTypes), [windowedPeer]);
  const techniques = useMemo(
    () =>
      countBy(
        windowedPeer,
        (incident) => incident.taxonomy.map((term) => `${term.id} ${term.label}`.trim()),
        "",
      ).filter((mark) => mark.key),
    [windowedPeer],
  );
  const actors = useMemo(
    () => countBy(windowedPeer, (incident) => incident.actors, "").filter((mark) => mark.key),
    [windowedPeer],
  );
  const heatmap = useMemo(() => sectorTechniqueHeatmap(windowedPeer), [windowedPeer]);
  const techniquesPresent = hasTechniqueData(windowedPeer);
  const industry = industryValues(filters);
  const location = locationCaption(filters);
  const bounds = dateBounds(data.incidents);
  const windowStart = clock.from || bounds.min;
  const windowEnd = clock.playhead || bounds.max;

  const openMembers = (members: string[]) => {
    setBrush(members);
    if (members[0]) onSelect({ kind: "incident", id: members[0] });
  };

  const stackedOption = useMemo<EChartsOption>(
    () => stackedChartOption(stacked),
    [stacked],
  );

  const barOption = (marks: CountMark[], color: string): EChartsOption => ({
    tooltip: { trigger: "axis" },
    grid: { left: 120, right: 16, top: 12, bottom: 24 },
    xAxis: { type: "value", minInterval: 1, ...axis() },
    yAxis: {
      type: "category",
      data: marks.map((mark) => mark.label),
      inverse: true,
      axisLabel: { color: token("--ink-muted", "#9aaba0"), width: 108, overflow: "truncate" },
      axisLine: { lineStyle: { color: token("--line", "#2c3b33") } },
    },
    series: [{ type: "bar", data: marks.map((mark) => mark.count), itemStyle: { color }, barMaxWidth: 16 }],
  });

  const heatmapOption = useMemo<EChartsOption>(() => {
    const dataPoints = heatmap.cells.map((cell) => [
      heatmap.techniques.findIndex((term) => term.id === cell.technique),
      heatmap.sectors.indexOf(cell.sector),
      cell.count,
    ]);
    return {
      tooltip: {
        formatter: (params: unknown) => {
          const value = (params as { value: number[] }).value;
          return `${heatmap.sectors[value[1]]} · ${heatmap.techniques[value[0]]?.label ?? ""}<br/>${value[2]} incidents`;
        },
      },
      grid: { left: 92, right: 18, top: 12, bottom: 64 },
      xAxis: { type: "category", data: heatmap.techniques.map((term) => term.label), axisLabel: { color: token("--ink-muted", "#9aaba0"), rotate: 28 } },
      yAxis: { type: "category", data: heatmap.sectors, axisLabel: { color: token("--ink-muted", "#9aaba0") } },
      visualMap: {
        min: 0,
        max: Math.max(1, ...heatmap.cells.map((cell) => cell.count)),
        orient: "horizontal",
        left: "center",
        bottom: 0,
        inRange: { color: [token("--bg-sunken", "#0c100e"), token("--severity-low", "#6f9a82"), token("--accent", "#c6a15b")] },
        textStyle: { color: token("--ink-muted", "#9aaba0") },
      },
      series: [{ type: "heatmap", data: dataPoints, label: { show: true, color: token("--ink", "#e7eee8") } }],
    };
  }, [heatmap]);

  const marketsInPeer = uniqueCount(windowedPeer, (incident) => visibleIncidentMarkets(incident.markets, filters));
  const sectorsInPeer = uniqueCount(windowedPeer, (incident) => incident.sectors);
  const actorsInPeer = uniqueCount(windowedPeer, (incident) => incident.actors);
  const techniquesInPeer = uniqueCount(windowedPeer, (incident) => incident.taxonomy.map((term) => term.id));

  return (
    <section
      className="analytics-view"
      aria-label="Analytical charts"
      data-time-ms={timeMs}
      data-playing={playing ? "true" : "false"}
      data-stack-mode={stackMode}
    >
      <div className="analytics-toolbar">
        <div>
          <p>
            Industry {industry.length ? industry.join(", ") : "all"}, location {location}.
            Window {windowStart ? formatDate(windowStart) : "start"} – {windowEnd ? formatDate(windowEnd) : "end"}
            {playing ? " · playing" : ""}. Counts are published incidents.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setBrush(null)}>
          Clear selection
        </Button>
      </div>

      {brush ? (
        <div className="kpi-row">
          <Kpi label="Incidents in selection" value={windowedPeer.length} />
          <Kpi label="Markets with incidents" value={marketsInPeer} />
          <Kpi label="Industries with incidents" value={sectorsInPeer} />
          <Kpi label="Attributed actors" value={actorsInPeer} />
          <Kpi label="ATT&CK techniques" value={techniquesInPeer} />
        </div>
      ) : null}

      <article className="chart-block chart-block-primary">
        <div className="chart-block-head">
          <div>
            <h3>Monthly incidents</h3>
            <p>Month on the horizontal axis, published incident count on the vertical axis. Long-tail categories are grouped as Other.</p>
          </div>
          <Tabs value={stackMode} onValueChange={(value) => setStackMode(value as StackMode)}>
            <TabsList aria-label="Stacked chart grouping">
              <TabsTrigger value="country">Stacked by Country</TabsTrigger>
              <TabsTrigger value="industry">Stacked by Industry</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        {stacked.rows.some((row) => row.total > 0) ? (
          <EChart
            option={stackedOption}
            ariaLabel={`Monthly incidents stacked by ${stackMode}`}
            height={360}
            onEvents={{
              click: (params) => {
                const month = stacked.rows[params.dataIndex ?? -1];
                const series = stacked.categories[params.seriesIndex ?? -1];
                const members = series ? month?.parts[series]?.members : month?.members;
                if (members?.length) openMembers(members);
              },
            }}
          />
        ) : (
          <p className="chart-empty">No dated incidents in the current industry, location, or time window.</p>
        )}
        <details className="chart-list-wrap">
          <summary>Monthly totals</summary>
          <ListEquivalent
            title="Monthly incidents"
            marks={stacked.rows.filter((row) => row.total > 0).map((row) => ({
              key: row.month,
              label: row.month,
              count: row.total,
              members: row.members,
            }))}
            onSelect={openMembers}
          />
        </details>
      </article>

      <div className="chart-grid">
        <BreakdownChart title="Top countries" marks={topMarks(countries)} color={token("--accent", "#c6a15b")} barOption={barOption} onSelect={openMembers} />
        <BreakdownChart title="Top industries" marks={topMarks(industries)} color={token("--severity-low", "#6f9a82")} barOption={barOption} onSelect={openMembers} />
        <BreakdownChart title="Attack types" marks={topMarks(attackTypes)} color={token("--chart-3", "#7d8fb3")} barOption={barOption} onSelect={openMembers} />
        <BreakdownChart
          title="MITRE ATT&CK techniques"
          marks={topMarks(techniques)}
          color={token("--chart-4", "#d0893b")}
          barOption={barOption}
          onSelect={openMembers}
          empty="No ATT&CK techniques are recorded on the current incidents. Techniques are not inferred for this chart."
        />
      </div>

      <BreakdownChart
        title="Attributed actors"
        marks={topMarks(actors)}
        color={token("--accent", "#c6a15b")}
        barOption={barOption}
        onSelect={openMembers}
        empty="No actor is named on the current incidents."
      />

      <article className="chart-block">
        <h3>Industry × technique</h3>
        {techniquesPresent ? (
          <>
            <p>Each cell counts incidents with a documented taxonomy term. Empty mappings are omitted.</p>
            <EChart
              option={heatmapOption}
              ariaLabel="Industry by technique heatmap"
              height={340}
              onEvents={{
                click: (params) => {
                  const value = params.value as number[] | undefined;
                  if (!value) return;
                  const cell = heatmap.cells.find(
                    (item) => item.technique === heatmap.techniques[value[0]]?.id && item.sector === heatmap.sectors[value[1]],
                  );
                  if (cell) openMembers(cell.members);
                },
              }}
            />
          </>
        ) : (
          <p className="chart-empty">
            No industry-by-technique heatmap: the current corpus has no documented ATT&CK or taxonomy links. Techniques are not inferred.
          </p>
        )}
      </article>
    </section>
  );
}

function stackedChartOption(stacked: StackedSeries): EChartsOption {
  return {
    tooltip: { trigger: "axis" },
    legend: {
      type: "scroll",
      data: stacked.categories,
      textStyle: { color: token("--ink-muted", "#9aaba0") },
      bottom: 0,
    },
    grid: { left: 40, right: 16, top: 24, bottom: 72 },
    xAxis: {
      type: "category",
      data: stacked.months,
      axisLabel: { color: token("--ink-muted", "#9aaba0"), rotate: stacked.months.length > 18 ? 40 : 0 },
      axisLine: { lineStyle: { color: token("--line", "#2c3b33") } },
    },
    yAxis: { type: "value", minInterval: 1, name: "Incidents", nameTextStyle: { color: token("--ink-muted", "#9aaba0") }, ...axis() },
    series: stacked.categories.map((category, index) => ({
      type: "bar" as const,
      name: category,
      stack: "incidents",
      emphasis: { focus: "series" as const },
      data: stacked.rows.map((row) => row.parts[category]?.count ?? 0),
      itemStyle: { color: STACK_COLORS[index % STACK_COLORS.length] },
      barMaxWidth: 28,
    })),
  };
}

function BreakdownChart({
  title,
  marks,
  color,
  barOption,
  onSelect,
  empty,
}: {
  title: string;
  marks: CountMark[];
  color: string;
  barOption: (marks: CountMark[], color: string) => EChartsOption;
  onSelect: (members: string[]) => void;
  empty?: string;
}) {
  return (
    <article className="chart-block">
      <h3>{title}</h3>
      {marks.length ? (
        <>
          <EChart
            option={barOption(marks, color)}
            ariaLabel={`${title} counts`}
            height={Math.max(180, marks.length * 28)}
            onEvents={{
              click: (params) => {
                const mark = marks[params.dataIndex ?? -1];
                if (mark) onSelect(mark.members);
              },
            }}
          />
          <ListEquivalent title={title} marks={marks} onSelect={onSelect} />
        </>
      ) : (
        <p className="chart-empty">{empty || `No ${title.toLowerCase()} in the current window.`}</p>
      )}
    </article>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="kpi-card">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function ListEquivalent({
  title,
  marks,
  onSelect,
}: {
  title: string;
  marks: CountMark[];
  onSelect: (members: string[]) => void;
}) {
  return (
    <ol className="chart-list" aria-label={`${title} list equivalent`}>
      {marks.map((mark) => (
        <li key={mark.key}>
          <button type="button" onClick={() => onSelect(mark.members)}>
            {mark.label}: {mark.count}
          </button>
        </li>
      ))}
    </ol>
  );
}
