export type StackedTooltipRow = {
  month: string;
  total: number;
  parts: Record<string, { count: number }>;
};

export type StackedTooltipSeries = {
  months: string[];
  rows: StackedTooltipRow[];
};

export type StackedTooltipParam = {
  seriesName?: string;
  name?: string;
  axisValue?: string | number;
  axisValueLabel?: string;
  value?: number | string | Array<number | string> | null;
  marker?: string;
  dataIndex?: number;
};

export type StackedTooltipStyle = {
  ink?: string;
  muted?: string;
  line?: string;
};

export type StackedTooltipSegment = {
  name: string;
  count: number;
  marker: string;
};

function asItems(params: unknown): StackedTooltipParam[] {
  if (Array.isArray(params)) return params as StackedTooltipParam[];
  if (params && typeof params === "object") return [params as StackedTooltipParam];
  return [];
}

function countOf(value: StackedTooltipParam["value"]): number {
  if (Array.isArray(value)) {
    const n = Number(value[1] ?? value[0] ?? 0);
    return Number.isFinite(n) ? n : 0;
  }
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function stackedMonthFromParams(params: unknown, stacked: StackedTooltipSeries): StackedTooltipRow | undefined {
  const first = asItems(params)[0];
  const month = String(first?.axisValueLabel || first?.axisValue || first?.name || "");
  if (month) {
    const byMonth = stacked.rows.find((row) => row.month === month);
    if (byMonth) return byMonth;
  }
  if (typeof first?.dataIndex === "number") return stacked.rows[first.dataIndex];
  return undefined;
}

export function stackedMonthTotal(params: unknown, stacked: StackedTooltipSeries): number {
  const row = stackedMonthFromParams(params, stacked);
  if (row && Number.isFinite(row.total)) return row.total;
  return asItems(params).reduce((sum, item) => sum + countOf(item.value), 0);
}

export function stackedTooltipSegments(params: unknown): StackedTooltipSegment[] {
  return asItems(params)
    .map((item) => ({
      name: String(item.seriesName || ""),
      count: countOf(item.value),
      marker: item.marker || "",
    }))
    .filter((item) => item.name && item.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function formatStackedMonthTooltip(
  params: unknown,
  stacked: StackedTooltipSeries,
  style: StackedTooltipStyle = {},
): string {
  const items = asItems(params);
  const row = stackedMonthFromParams(params, stacked);
  const month = row?.month || String(items[0]?.axisValueLabel || items[0]?.axisValue || items[0]?.name || "");
  const total = stackedMonthTotal(params, stacked);
  const ink = style.ink || "#e6eef3";
  const muted = style.muted || "#8ea0ad";
  const line = style.line || "#24323c";
  const rows = stackedTooltipSegments(params)
    .map(
      (item) =>
        `<div style="display:flex;align-items:center;gap:6px;margin-top:2px;color:${ink}">${item.marker}<span>${escapeHtml(item.name)}</span><span style="margin-left:auto;font-variant-numeric:tabular-nums">${item.count}</span></div>`,
    )
    .join("");
  return [
    `<div style="color:${muted};font-size:11px;margin-bottom:4px">${escapeHtml(month)}</div>`,
    `<div style="color:${ink};font-weight:700;margin-bottom:6px;padding-bottom:4px;border-bottom:1px solid ${line}">Total: ${total} incidents</div>`,
    rows,
  ].join("");
}
