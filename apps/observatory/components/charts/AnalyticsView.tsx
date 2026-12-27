"use client";

import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { formatDate } from "@/lib/format";
import type { VizProps } from "@/lib/types";
import {
  alignMarks,
  distribution,
  hasTechniqueData,
  industryBaseline,
  scopedIncidents,
  sectorTechniqueHeatmap,
  sparkSeries,
  velocitySeries,
  type CountMark,
} from "./chartModel";
import {
  inTimeWindow,
  industryValues,
  locationValues,
  readStoredTime,
  subscribeTime,
  timeFromFilters,
  writeTime,
  type TimeWindow,
} from "./observatoryTime";
import "./analytics.css";

const EChart = dynamic(() => import("./EChart"), {
  ssr: false,
  loading: () => <p className="chart-empty">Loading chart…</p>,
});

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

export function AnalyticsView({ data, filters, onSelect }: VizProps) {
  const peer = useMemo(() => scopedIncidents(data.incidents, filters), [data.incidents, filters]);
  const baseline = useMemo(() => industryBaseline(data.incidents, filters), [data.incidents, filters]);
  const dates = useMemo(
    () => [...new Set(peer.map((incident) => incident.occurredAt).filter(Boolean))].sort(),
    [peer],
  );
  const [granularity, setGranularity] = useState<"day" | "month">("day");
  const [brush, setBrush] = useState<string[] | null>(null);
  const [time, setTime] = useState<TimeWindow>(() => ({ ...readStoredTime(), ...timeFromFilters(filters) }));

  useEffect(() => subscribeTime(setTime), []);
  useEffect(() => {
    const fromShell = timeFromFilters(filters);
    if (fromShell.date || fromShell.from || fromShell.to) setTime((current) => ({ ...current, ...fromShell }));
  }, [filters]);

  const windowedPeer = useMemo(
    () => peer.filter((incident) => inTimeWindow(incident.occurredAt, time) && (!brush || brush.includes(incident.id))),
    [brush, peer, time],
  );
  const windowedBaseline = useMemo(
    () => baseline.filter((incident) => inTimeWindow(incident.occurredAt, time)),
    [baseline, time],
  );

  const velocity = useMemo(() => velocitySeries(windowedPeer, data.timeline, granularity), [data.timeline, granularity, windowedPeer]);
  const baselineVelocity = useMemo(
    () => velocitySeries(windowedBaseline, data.timeline, granularity),
    [data.timeline, granularity, windowedBaseline],
  );
  const contrast = useMemo(() => alignMarks(velocity, baselineVelocity), [baselineVelocity, velocity]);
  const severity = useMemo(() => distribution(windowedPeer, "severity"), [windowedPeer]);
  const confidence = useMemo(() => distribution(windowedPeer, "confidence"), [windowedPeer]);
  const heatmap = useMemo(() => sectorTechniqueHeatmap(windowedPeer), [windowedPeer]);
  const techniquesPresent = hasTechniqueData(windowedPeer);
  const industry = industryValues(filters);
  const location = locationValues(filters);

  const openMembers = (members: string[]) => {
    setBrush(members);
    if (members[0]) onSelect({ kind: "incident", id: members[0] });
  };

  const velocityOption = useMemo<EChartsOption>(
    () => ({
      tooltip: { trigger: "axis" },
      legend: {
        data: location.length ? ["Peer filter", "Industry baseline"] : ["Peer filter"],
        textStyle: { color: token("--ink-muted", "#9aaba0") },
      },
      grid: { left: 36, right: 16, top: 36, bottom: 36 },
      xAxis: { type: "category", data: contrast.map((row) => row.key), ...axis() },
      yAxis: { type: "value", minInterval: 1, ...axis() },
      series: [
        {
          type: "line",
          name: "Peer filter",
          data: contrast.map((row) => row.peer),
          symbol: "circle",
          symbolSize: 8,
          lineStyle: { color: token("--accent", "#c6a15b"), width: 2 },
          itemStyle: { color: token("--accent", "#c6a15b") },
          areaStyle: { color: "color-mix(in srgb, var(--accent) 16%, transparent)" },
        },
        ...(location.length
          ? [
              {
                type: "line" as const,
                name: "Industry baseline",
                data: contrast.map((row) => row.baseline),
                symbol: "diamond",
                symbolSize: 7,
                lineStyle: { color: token("--severity-low", "#6f9a82"), width: 2, type: "dashed" as const },
                itemStyle: { color: token("--severity-low", "#6f9a82") },
              },
            ]
          : []),
      ],
    }),
    [contrast, location.length],
  );

  const barOption = (marks: CountMark[], color: string): EChartsOption => ({
    tooltip: { trigger: "axis" },
    grid: { left: 92, right: 16, top: 12, bottom: 24 },
    xAxis: { type: "value", minInterval: 1, ...axis() },
    yAxis: { type: "category", data: marks.map((mark) => mark.label), ...axis() },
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

  const dateIndex = Math.max(0, dates.indexOf(time.date || dates.at(-1) || ""));
  const marketsInPeer = new Set(windowedPeer.flatMap((incident) => incident.markets)).size;
  const sectorsInPeer = new Set(windowedPeer.flatMap((incident) => incident.sectors)).size;

  useEffect(() => {
    if (!time.playing || dates.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setTime((current) => {
        const index = Math.max(0, dates.indexOf(current.date || dates[0]));
        const nextDate = dates[Math.min(dates.length - 1, index + 1)];
        const next = { ...current, date: nextDate, to: nextDate, playing: nextDate !== dates.at(-1) };
        writeTime(next);
        return next;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [dates, time.playing]);

  return (
    <section className="analytics-view" aria-label="Analytical charts">
      <div className="analytics-toolbar">
        <div>
          <p>
            Peer filter: industry {industry.length ? industry.join(", ") : "all"}, location {location.length ? location.join(", ") : "all"}.
            Industry baseline keeps the industry scope and drops the location cut.
          </p>
        </div>
        <div className="time-scrub">
          <label>
            Grain{" "}
            <select value={granularity} onChange={(event) => setGranularity(event.target.value as "day" | "month")}>
              <option value="day">Day</option>
              <option value="month">Month</option>
            </select>
          </label>
          <button
            type="button"
            className="icon-btn"
            aria-label={time.playing ? "Pause playback" : "Play playback"}
            onClick={() => {
              const next = { ...time, playing: !time.playing, date: time.date || dates[0] || "", to: time.date || dates[0] || "" };
              setTime(next);
              writeTime(next);
            }}
          >
            {time.playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          {dates.length > 0 && (
            <input
              type="range"
              min={0}
              max={Math.max(dates.length - 1, 0)}
              value={dateIndex}
              aria-label="Timeline playback"
              onChange={(event) => {
                const date = dates[Number(event.target.value)] ?? "";
                const next = { ...time, date, to: date, playing: false };
                setTime(next);
                writeTime(next);
              }}
            />
          )}
          <span className="muted">{time.date ? formatDate(time.date) : "Full span"}</span>
          <button type="button" className="chip" onClick={() => { setBrush(null); const next = { date: "", from: "", to: "", playing: false }; setTime(next); writeTime(next); }}>
            Clear window
          </button>
        </div>
      </div>

      <div className="kpi-row">
        <Kpi label="Incidents in window" value={windowedPeer.length} spark={sparkSeries(velocity)} />
        <Kpi label="Locations" value={marketsInPeer} spark={sparkSeries(velocity)} />
        <Kpi label="Industries" value={sectorsInPeer} spark={sparkSeries(velocity)} />
        <Kpi
          label="Baseline incidents"
          value={windowedBaseline.length}
          spark={sparkSeries(baselineVelocity)}
        />
      </div>

      <article className="chart-block">
        <h3>Incident velocity</h3>
        <p>Peer counts against the industry baseline. Select a point to open its first record and keep that bucket.</p>
        {contrast.length ? (
          <EChart
            option={velocityOption}
            ariaLabel="Incident velocity timeline"
            height={300}
            onEvents={{
              click: (params) => {
                const row = contrast[params.dataIndex ?? -1];
                if (!row) return;
                const date = row.key.length === 7 ? `${row.key}-01` : row.key;
                const next = { ...time, date, to: row.key.length === 7 ? `${row.key}-31` : row.key, playing: false };
                setTime(next);
                writeTime(next);
                openMembers(row.members);
              },
            }}
          />
        ) : (
          <p className="chart-empty">No dated incidents in the current industry, location, or time window.</p>
        )}
        <ListEquivalent title="Incident velocity" marks={velocity} onSelect={openMembers} />
      </article>

      <div className="chart-grid">
        <article className="chart-block">
          <h3>Severity</h3>
          <p>Empty severity codes stay unspecified. Values are not inferred.</p>
          <EChart
            option={barOption(severity, token("--severity-high", "#d0893b"))}
            ariaLabel="Severity distribution"
            onEvents={{
              click: (params) => {
                const mark = severity[params.dataIndex ?? -1];
                if (mark) openMembers(mark.members);
              },
            }}
          />
          <ListEquivalent title="Severity" marks={severity} onSelect={openMembers} />
        </article>
        <article className="chart-block">
          <h3>Confidence</h3>
          <p>High and medium follow confirmed and reported status in the export.</p>
          <EChart
            option={barOption(confidence, token("--severity-low", "#6f9a82"))}
            ariaLabel="Confidence distribution"
            onEvents={{
              click: (params) => {
                const mark = confidence[params.dataIndex ?? -1];
                if (mark) openMembers(mark.members);
              },
            }}
          />
          <ListEquivalent title="Confidence" marks={confidence} onSelect={openMembers} />
        </article>
      </div>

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

function Kpi({ label, value, spark }: { label: string; value: number; spark: number[] }) {
  return (
    <div className="kpi-card">
      <strong>{value}</strong>
      <span>{label}</span>
      <EChart option={{
        grid: { left: 0, right: 0, top: 4, bottom: 0 },
        xAxis: { type: "category", show: false, data: spark.map((_, index) => index) },
        yAxis: { type: "value", show: false },
        series: [{ type: "line", data: spark, symbol: "none", lineStyle: { color: "#c6a15b", width: 1.6 }, areaStyle: { color: "#c6a15b", opacity: 0.12 } }],
      }} ariaLabel={`${label} sparkline`} height={36} />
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
