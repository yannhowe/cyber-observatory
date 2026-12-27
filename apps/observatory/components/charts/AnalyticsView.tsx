"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { controlCategoryLabel, UNCLASSIFIED_CONTROL } from "@/lib/controlCategories";
import { dateBounds } from "@/lib/filters";
import { formatDate } from "@/lib/format";
import type { BreakdownMode, VizProps } from "@/lib/types";
import {
  countBy,
  monthlyStacked,
  sankeyGraph,
  scopedCountryIncidents,
  scopedIncidents,
  topMarks,
  uniqueCount,
  type CountMark,
  type SankeyGraph,
  type SankeyMode,
  type StackMode,
  type StackedSeries,
} from "./chartModel";
import { locationCaption, visibleIncidentMarkets } from "@/lib/region";
import { resolveSliceMembers } from "@/lib/slice";
import { ChartSkeleton } from "@/components/motion/HydrationSkeleton";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { SlidingPills } from "@/components/motion/SlidingPills";
import { TiltCard } from "@/components/motion/TiltCard";
import { ChartInfo } from "./ChartInfo";
import { industryValues, shellClock } from "./observatoryTime";
import { formatStackedMonthTooltip } from "./stackedTooltip";
import "./analytics.css";

const EChart = dynamic(() => import("./EChart"), {
  ssr: false,
  loading: () => <ChartSkeleton />,
});

const STACK_COLORS = ["#c9a45a", "#6f9a82", "#7d8fb3", "#d0893b", "#d06a52", "#8b7bb8", "#4f8f9a", "#b08968", "#8ea0ad"];

const BREAKDOWN_TABS: { id: BreakdownMode; label: string }[] = [
  { id: "countries", label: "Countries" },
  { id: "industries", label: "Industries" },
  { id: "attack-types", label: "Attack types" },
  { id: "control-categories", label: "Control categories" },
  { id: "actors", label: "Attributed actors" },
];

function monthlyInfoCopy(mode: StackMode) {
  return mode === "industry"
    ? "Helps security leaders and analysts see when published incident volume spiked and which industry drove each wave."
    : "Helps security leaders and analysts see when published incident volume spiked and which country drove each wave.";
}

function flowInfoCopy(mode: SankeyMode) {
  if (mode === "actor-industry-country") {
    return "Helps researchers and defenders trace how named actors, industries, and countries connect across multi-hop paths.";
  }
  if (mode === "country-industry-control") {
    return "Helps researchers and defenders trace how countries, industries, and control gaps connect across multi-hop paths.";
  }
  return "Helps researchers and defenders trace how countries, industries, and attack types connect across multi-hop paths.";
}

function breakdownInfoCopy(mode: BreakdownMode) {
  if (mode === "industries") return "Helps you quickly rank the top industries in the current filter window.";
  if (mode === "attack-types") return "Helps you quickly rank the top attack types in the current filter window.";
  if (mode === "control-categories") {
    return "Helps you quickly rank the top control categories, including Unclassified and Cloud / CSPM, in the current filter window.";
  }
  if (mode === "actors") return "Helps you quickly rank the top named actors in the current filter window.";
  return "Helps you quickly rank the top countries in the current filter window.";
}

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

export function AnalyticsView({
  data,
  filters,
  onSelect,
  timeMs,
  playing,
  stackMode: stackModeProp,
  sankeyMode: sankeyModeProp,
  includeUnclassified: unclassifiedProp,
  slice,
  breakdownMode: breakdownModeProp,
  onStackMode,
  onSankeyMode,
  onUnclassified,
  onSlice,
  onBreakdownMode,
}: VizProps & {
  stackMode?: StackMode;
  sankeyMode?: SankeyMode;
  includeUnclassified?: boolean;
  slice?: string;
  breakdownMode?: BreakdownMode;
  onStackMode?: (mode: StackMode) => void;
  onSankeyMode?: (mode: SankeyMode) => void;
  onUnclassified?: (value: boolean) => void;
  onSlice?: (slice: string, title?: string) => void;
  onBreakdownMode?: (mode: BreakdownMode) => void;
}) {
  const clock = shellClock(filters, timeMs, playing);
  const peer = useMemo(() => scopedIncidents(data.incidents, filters), [data.incidents, filters]);
  const countryPeer = useMemo(() => scopedCountryIncidents(data.incidents, filters), [data.incidents, filters]);
  const [stackModeState, setStackModeState] = useState<StackMode>("country");
  const [sankeyModeState, setSankeyModeState] = useState<SankeyMode>("country-industry-event");
  const [breakdownModeState, setBreakdownModeState] = useState<BreakdownMode>("countries");
  const [includeUnclassifiedState, setIncludeUnclassifiedState] = useState(true);
  const [brushState, setBrushState] = useState<string[] | null>(null);
  const [viewportWidth, setViewportWidth] = useState(1440);
  const stackMode = stackModeProp ?? stackModeState;
  const sankeyMode = sankeyModeProp ?? sankeyModeState;
  const breakdownMode = breakdownModeProp ?? breakdownModeState;
  const includeUnclassified = unclassifiedProp ?? includeUnclassifiedState;
  const setStackMode = onStackMode ?? setStackModeState;
  const setSankeyMode = onSankeyMode ?? setSankeyModeState;
  const setBreakdownMode = onBreakdownMode ?? setBreakdownModeState;
  const setBrush = setBrushState;

  useEffect(() => {
    const update = () => setViewportWidth(window.innerWidth);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const narrow = viewportWidth <= 700;
  const restoredBrush = useMemo(
    () =>
      slice
        ? resolveSliceMembers(slice, data.incidents, filters, {
            stack: stackMode,
            sankey: sankeyMode,
            unclassified: includeUnclassified,
            from: clock.from,
            to: clock.playhead || clock.to,
            topN: narrow ? 4 : 8,
          })
        : null,
    [clock.from, clock.playhead, clock.to, data.incidents, filters, includeUnclassified, narrow, sankeyMode, slice, stackMode],
  );
  const brush = slice ? (restoredBrush?.length ? restoredBrush : null) : brushState;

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
  const controlCategories = useMemo(
    () =>
      countBy(windowedPeer, (incident) => {
        const recorded = [...new Set((incident.controlCategories ?? []).map((value) => value.trim()).filter(Boolean))];
        return recorded.length ? recorded : [UNCLASSIFIED_CONTROL];
      }).map((mark) => ({ ...mark, label: controlCategoryLabel(mark.key) })),
    [windowedPeer],
  );
  const actors = useMemo(
    () => countBy(windowedPeer, (incident) => incident.actors, "").filter((mark) => mark.key),
    [windowedPeer],
  );
  const industry = industryValues(filters);
  const location = locationCaption(filters);
  const bounds = dateBounds(data.incidents);
  const windowStart = clock.from || bounds.min;
  const windowEnd = clock.playhead || bounds.max;

  const openMembers = (members: string[], title = "Selected slice", token = "") => {
    if (!members.length) return;
    setBrush(members);
    const sliceToken = token || `ids:${members.join(",")}`;
    onSelect({ kind: "group", title, incidentIds: members, slice: sliceToken });
  };

  const clearBrush = () => {
    setBrushState(null);
    onSlice?.("");
  };

  const stackedOption = useMemo<EChartsOption>(
    () => stackedChartOption(stacked),
    [stacked],
  );
  const sankey = useMemo(
    () => sankeyGraph(windowedCountryPeer, sankeyMode, { includeUnclassified, topN: narrow ? 4 : 8 }),
    [includeUnclassified, narrow, sankeyMode, windowedCountryPeer],
  );
  const sankeyOption = useMemo<EChartsOption>(
    () => sankeyChartOption(sankey, sankeyMode, narrow),
    [narrow, sankey, sankeyMode],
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
        <Button type="button" variant="outline" size="sm" onClick={clearBrush}>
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
            <div className="chart-title-row">
              <h3>Monthly incidents</h3>
              <ChartInfo title="Monthly incidents" copy={monthlyInfoCopy(stackMode)} />
            </div>
            <p>Month on the horizontal axis, published incident count on the vertical axis. Long-tail categories are grouped as Other.</p>
          </div>
          <Tabs value={stackMode} onValueChange={(value) => setStackMode(value as StackMode)}>
            <SlidingPills activeKey={stackMode}>
              <TabsList aria-label="Stacked chart grouping">
                <TabsTrigger value="country">Stacked by Country</TabsTrigger>
                <TabsTrigger value="industry">Stacked by Industry</TabsTrigger>
              </TabsList>
            </SlidingPills>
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
                if (members?.length) {
                  openMembers(
                    members,
                    series ? `${month?.month} · ${series}` : month?.month || "Monthly incidents",
                    series ? `stack:${month?.month}:${series}` : `month:${month?.month}`,
                  );
                }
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
            onSelect={(members, title) => openMembers(members, title, `month:${title}`)}
            titleFor={(mark) => mark.label}
          />
        </details>
      </article>

      <article className="chart-block chart-block-sankey">
        <div className="chart-block-head">
          <div>
            <div className="chart-title-row">
              <h3>Flow</h3>
              <ChartInfo title="Flow" copy={flowInfoCopy(sankeyMode)} />
            </div>
            <p>
              First-order counts of published incidents. Long-tail countries, industries, actors, and event types fold into Other.
              {sankeyMode === "actor-industry-country"
                ? " Only incidents with a named actor are shown."
                : ""}
              {sankeyMode === "country-industry-control"
                ? " An incident with more than one control category contributes one flow per category."
                : ""}
            </p>
          </div>
          <div className="sankey-controls">
            <Tabs value={sankeyMode} onValueChange={(value) => setSankeyMode(value as SankeyMode)}>
              <SlidingPills activeKey={sankeyMode}>
                <TabsList aria-label="Sankey flow grouping">
                  <TabsTrigger value="country-industry-event">Country → Industry → Event Type</TabsTrigger>
                  <TabsTrigger value="actor-industry-country">Actor → Industry → Country</TabsTrigger>
                  <TabsTrigger value="country-industry-control">Country → Industry → Control Category</TabsTrigger>
                </TabsList>
              </SlidingPills>
            </Tabs>
            {sankeyMode === "country-industry-control" ? (
              <Button
                type="button"
                size="sm"
                variant={includeUnclassified ? "default" : "outline"}
                aria-pressed={includeUnclassified}
                onClick={() => {
                  const next = !includeUnclassified;
                  setIncludeUnclassifiedState(next);
                  onUnclassified?.(next);
                }}
              >
                {includeUnclassified ? "Unclassified shown" : "Unclassified hidden"}
              </Button>
            ) : null}
          </div>
        </div>
        {brush ? (
          <div className="sankey-brush-bar">
            <Button type="button" onClick={clearBrush}>
              Back to overview
            </Button>
            <Badge variant="outline" className="sankey-brush-note">
              Showing {windowedPeer.length} of {peer.length} incidents
            </Badge>
          </div>
        ) : null}
        {sankey.links.length ? (
          <>
            <EChart
              option={sankeyOption}
              ariaLabel={`Sankey flow for ${sankeyMode}`}
              height={narrow ? 420 : sankeyMode === "actor-industry-country" ? 560 : 480}
              onEvents={{
                click: (params) => {
                  const data = params.data as
                    | { members?: string[]; source?: string; target?: string; name?: string }
                    | undefined;
                  if (!data?.members?.length) return;
                  if (params.dataType === "edge" && data.source && data.target) {
                    openMembers(
                      data.members,
                      `${sankeySliceLabel(data.source, sankey, sankeyMode)} → ${sankeySliceLabel(data.target, sankey, sankeyMode)}`,
                      `link:${data.source}|${data.target}`,
                    );
                    return;
                  }
                  const nodeName = params.name || data.name || "";
                  openMembers(data.members, sankeySliceLabel(nodeName, sankey, sankeyMode), nodeName ? `sankey:${nodeName}` : "");
                },
              }}
            />
            {narrow ? <SankeyLegend graph={sankey} mode={sankeyMode} onSelect={openMembers} /> : null}
            <details className="chart-list-wrap">
              <summary>Flow totals</summary>
              <ListEquivalent
                title="Sankey flows"
                marks={sankey.links.map((link) => ({
                  key: `${link.source}-${link.target}`,
                  label: `${displaySankeyLabel(link.source, sankeyMode)} → ${displaySankeyLabel(link.target, sankeyMode)}`,
                  count: link.value,
                  members: link.members,
                }))}
                onSelect={(members, title) => {
                  const link = sankey.links.find(
                    (item) => `${displaySankeyLabel(item.source, sankeyMode)} → ${displaySankeyLabel(item.target, sankeyMode)}` === title,
                  );
                  openMembers(members, title, link ? `link:${link.source}|${link.target}` : "");
                }}
                titleFor={(mark) => mark.label}
              />
            </details>
          </>
        ) : (
          <p className="chart-empty">
            {sankeyMode === "actor-industry-country"
              ? "No named actor is recorded on the current incidents."
              : "No incidents in the current industry, location, or time window."}
          </p>
        )}
      </article>

      <article className="chart-block chart-block-breakdowns">
        <div className="chart-block-head">
          <div>
            <div className="chart-title-row">
              <h3>Breakdowns</h3>
              <ChartInfo title="Breakdowns" copy={breakdownInfoCopy(breakdownMode)} />
            </div>
            <p>Ranked first-order counts of published incidents in the current window. Click a bar to open that slice list.</p>
          </div>
          <Tabs value={breakdownMode} onValueChange={(value) => setBreakdownMode(value as BreakdownMode)}>
            <SlidingPills activeKey={breakdownMode}>
              <TabsList aria-label="Breakdown ranking">
                {BREAKDOWN_TABS.map((tab) => (
                  <TabsTrigger key={tab.id} value={tab.id}>
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </SlidingPills>
          </Tabs>
        </div>
        <BreakdownChart
          title={BREAKDOWN_TABS.find((tab) => tab.id === breakdownMode)?.label ?? "Breakdowns"}
          marks={
            breakdownMode === "countries"
              ? topMarks(countries)
              : breakdownMode === "industries"
                ? topMarks(industries)
                : breakdownMode === "attack-types"
                  ? topMarks(attackTypes)
                  : breakdownMode === "control-categories"
                    ? topMarks(controlCategories)
                    : topMarks(actors)
          }
          color={
            breakdownMode === "industries"
              ? token("--severity-low", "#6f9a82")
              : breakdownMode === "attack-types"
                ? token("--chart-3", "#7d8fb3")
                : token("--accent", "#c6a15b")
          }
          barOption={barOption}
          barKind={
            breakdownMode === "attack-types"
              ? "events"
              : breakdownMode === "control-categories"
                ? "control-categories"
                : breakdownMode
          }
          onSelect={openMembers}
          empty={
            breakdownMode === "actors"
              ? "No actor is named on the current incidents."
              : undefined
          }
        />
      </article>
    </section>
  );
}

const SHORT_SANKEY_LABELS: Record<string, string> = {
  "Public Administration": "Public admin",
  "Finance and Insurance": "Finance",
  "Health Care and Social Assistance": "Health care",
  "Professional, Scientific, and Technical Services": "Professional",
  "Transportation and Warehousing": "Transport",
  "Exploitation of Application Server": "App server",
  "Exploitation Of Application Server": "App server",
  "Exploitation of End Hosts": "End hosts",
  "Exploitation of Network Infrastructure": "Network gear",
  "External Denial of Service": "External DoS",
  "External Denial Of Service": "External DoS",
  "External denial of service": "External DoS",
  "Internal Denial of Service": "Internal DoS",
  "Message Manipulation": "Msg. manipulation",
  "Third-Party / Supply Chain": "Third-party",
};

function sankeySliceLabel(name: string, graph: SankeyGraph, mode: SankeyMode) {
  const node = graph.nodes.find((item) => item.name === name);
  return displaySankeyLabel(node?.name || name, mode);
}

function displaySankeyLabel(name: string, mode: SankeyMode, narrow = false) {
  const raw = name.slice(2);
  const labelled = mode === "country-industry-control" && name.startsWith("R:") ? controlCategoryLabel(raw) : raw;
  if (SHORT_SANKEY_LABELS[labelled] && (narrow || name.startsWith("M:") || name.startsWith("R:"))) {
    return narrow ? SHORT_SANKEY_LABELS[labelled] : labelled;
  }
  if (narrow) return labelled.length > 12 ? `${labelled.slice(0, 11)}…` : labelled;
  if (mode === "actor-industry-country" && name.startsWith("L:") && labelled.length > 14) {
    return `${labelled.slice(0, 13)}…`;
  }
  if (name.startsWith("L:") && labelled.length > 18) return `${labelled.slice(0, 17)}…`;
  return labelled;
}

function sankeyChartOption(graph: SankeyGraph, mode: SankeyMode, narrow: boolean): EChartsOption {
  return {
    tooltip: {
      trigger: "item",
      formatter: (params: unknown) => {
        const item = params as { dataType?: string; data?: { source?: string; target?: string; value?: number }; name?: string };
        if (item.dataType === "edge" && item.data) {
          return `${displaySankeyLabel(item.data.source ?? "", mode)} → ${displaySankeyLabel(item.data.target ?? "", mode)}<br/>${item.data.value ?? 0} incidents`;
        }
        return `${displaySankeyLabel(item.name ?? "", mode)}<br/>${(item.data as { members?: string[] } | undefined)?.members?.length ?? 0} incidents`;
      },
    },
    series: [
      {
        type: "sankey",
        emphasis: { focus: "adjacency" },
        nodeAlign: "justify",
        orient: "horizontal",
        nodeGap: narrow ? 14 : mode === "actor-industry-country" ? 18 : 12,
        nodeWidth: narrow ? 8 : 14,
        left: narrow ? 78 : mode === "actor-industry-country" ? 108 : 72,
        right: narrow ? 78 : 188,
        top: 16,
        bottom: 16,
        draggable: false,
        data: graph.nodes.map((node, index) => ({
          name: node.name,
          displayLabel: displaySankeyLabel(node.name, mode, narrow),
          members: node.members,
          itemStyle: { color: STACK_COLORS[index % STACK_COLORS.length] },
          label: {
            show: true,
            position: node.name.startsWith("L:") ? "left" : "right",
            width: narrow ? 68 : undefined,
            overflow: "truncate",
          },
        })),
        links: graph.links.map((link) => ({
          source: link.source,
          target: link.target,
          value: link.value,
          members: link.members,
        })),
        lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.35 },
        label: {
          show: true,
          color: token("--ink", "#e6eef3"),
          fontSize: narrow ? 9 : 11,
          formatter: (params: unknown) => {
            const item = params as { data?: { displayLabel?: string }; name?: string };
            return item.data?.displayLabel || displaySankeyLabel(item.name ?? "", mode, narrow);
          },
        },
      },
    ],
  };
}

function SankeyLegend({
  graph,
  mode,
  onSelect,
}: {
  graph: SankeyGraph;
  mode: SankeyMode;
  onSelect: (members: string[], title: string, token?: string) => void;
}) {
  const columns = [
    { prefix: "L:", title: mode === "actor-industry-country" ? "Actor" : "Country" },
    { prefix: "M:", title: "Industry" },
    {
      prefix: "R:",
      title: mode === "country-industry-event" ? "Event type" : mode === "actor-industry-country" ? "Country" : "Control category",
    },
  ];
  return (
    <div className="sankey-legend" aria-label="Sankey node counts">
      {columns.map((column) => (
        <div key={column.prefix}>
          <h4>{column.title}</h4>
          <ul>
            {graph.nodes
              .filter((node) => node.name.startsWith(column.prefix))
              .sort((a, b) => b.members.length - a.members.length || a.label.localeCompare(b.label))
              .map((node) => {
                const colorIndex = graph.nodes.findIndex((item) => item.name === node.name);
                return (
                  <li key={node.name}>
                    <button type="button" onClick={() => onSelect(node.members, displaySankeyLabel(node.name, mode), `sankey:${node.name}`)}>
                      <i style={{ background: STACK_COLORS[colorIndex % STACK_COLORS.length] }} />
                      {displaySankeyLabel(node.name, mode, true)}: {node.members.length}
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function stackedChartOption(stacked: StackedSeries): EChartsOption {
  const ink = token("--ink", "#e6eef3");
  const muted = token("--ink-muted", "#8ea0ad");
  const line = token("--line", "#24323c");
  return {
    tooltip: {
      trigger: "axis",
      backgroundColor: token("--bg-raised", "#141c23"),
      borderColor: line,
      textStyle: { color: ink, fontSize: 12 },
      extraCssText: "box-shadow: 0 8px 24px rgba(4, 8, 12, 0.45);",
      formatter: (params: unknown) => formatStackedMonthTooltip(params, stacked, { ink, muted, line }),
    },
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
  barKind,
  onSelect,
  empty,
}: {
  title: string;
  marks: CountMark[];
  color: string;
  barOption: (marks: CountMark[], color: string) => EChartsOption;
  barKind: string;
  onSelect: (members: string[], title: string, token?: string) => void;
  empty?: string;
}) {
  if (!marks.length) {
    return <p className="chart-empty">{empty || `No ${title.toLowerCase()} in the current window.`}</p>;
  }
  return (
    <>
      <EChart
        option={barOption(marks, color)}
        ariaLabel={`${title} counts`}
        height={Math.max(180, marks.length * 28)}
        onEvents={{
          click: (params) => {
            const mark = marks[params.dataIndex ?? -1];
            if (mark) onSelect(mark.members, `${title} · ${mark.label}`, `bar:${barKind}:${mark.key}`);
          },
        }}
      />
      <ListEquivalent
        title={title}
        marks={marks}
        onSelect={onSelect}
        titleFor={(mark) => `${title} · ${mark.label}`}
        tokenFor={(mark) => `bar:${barKind}:${mark.key}`}
      />
    </>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <TiltCard className="kpi-card">
      <RollingNumber value={value} />
      <span>{label}</span>
    </TiltCard>
  );
}

function ListEquivalent({
  title,
  marks,
  onSelect,
  titleFor,
  tokenFor,
}: {
  title: string;
  marks: CountMark[];
  onSelect: (members: string[], title: string, token?: string) => void;
  titleFor: (mark: CountMark) => string;
  tokenFor?: (mark: CountMark) => string;
}) {
  return (
    <ol className="chart-list" aria-label={`${title} list equivalent`}>
      {marks.map((mark) => (
        <li key={mark.key}>
          <button type="button" onClick={() => onSelect(mark.members, titleFor(mark), tokenFor?.(mark))}>
            {mark.label}: {mark.count}
          </button>
        </li>
      ))}
    </ol>
  );
}
