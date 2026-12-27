export type PresetView = "overview" | "graph" | "directory";

export const DEFAULT_VIEW: PresetView = "overview";

/** Legacy top-level views. Spatial and Analytics open Overview. Graph stays Graph. */
const VIEW_ALIASES: Record<string, PresetView> = {
  overview: "overview",
  spatial: "overview",
  analytics: "overview",
  map: "overview",
  globe: "overview",
  record: "overview",
  brief: "overview",
  graph: "graph",
  directory: "directory",
  explorer: "directory",
};

export function parseView(value: string | null | undefined, fallback: PresetView = DEFAULT_VIEW): PresetView {
  if (!value) return fallback;
  return VIEW_ALIASES[value] ?? DEFAULT_VIEW;
}

export function isLegacyAnalyticsView(value: string | null | undefined) {
  return value === "analytics";
}
