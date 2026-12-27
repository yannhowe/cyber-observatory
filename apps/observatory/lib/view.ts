export type PresetView = "spatial" | "analytics" | "graph" | "directory";

export const DEFAULT_VIEW: PresetView = "spatial";

/** Legacy top-level views. Record falls back to Spatial. Graph stays Graph. */
const VIEW_ALIASES: Record<string, PresetView> = {
  spatial: "spatial",
  map: "spatial",
  analytics: "analytics",
  overview: "analytics",
  graph: "graph",
  directory: "directory",
  explorer: "directory",
};

export function parseView(value: string | null | undefined, fallback: PresetView = DEFAULT_VIEW): PresetView {
  if (!value) return fallback;
  return VIEW_ALIASES[value] ?? DEFAULT_VIEW;
}
