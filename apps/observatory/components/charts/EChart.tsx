"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";

type ChartHandler = (params: echarts.ECElementEvent) => void;

type Props = {
  option: echarts.EChartsOption;
  onEvents?: Record<string, ChartHandler>;
  ariaLabel: string;
  height?: number;
};

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function token(name: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export default function EChart({ option, onEvents, ariaLabel, height = 260 }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: "canvas" });
    chartRef.current = chart;
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.setOption(
      {
        animation: !reducedMotion(),
        backgroundColor: "transparent",
        textStyle: { color: token("--ink", "#e7eee8"), fontFamily: "IBM Plex Sans, sans-serif" },
        ...option,
      },
      { notMerge: true },
    );
  }, [option]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !onEvents) return;
    const wrapped = Object.entries(onEvents).map(([name, handler]) => {
      const listener = (params: unknown) => handler(params as echarts.ECElementEvent);
      chart.on(name, listener);
      return [name, listener] as const;
    });
    return () => {
      for (const [name, listener] of wrapped) chart.off(name, listener);
    };
  }, [onEvents]);

  return <div ref={ref} className="chart-canvas" style={{ height }} role="img" aria-label={ariaLabel} />;
}
