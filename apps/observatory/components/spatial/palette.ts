import { present } from "./text";

export function severityColor(severity: string, fallback = "#c6a15b"): string {
  const key = present(severity).toLowerCase();
  if (key === "critical") return "#d06a52";
  if (key === "high") return "#d0893b";
  if (key === "medium") return "#c4a15a";
  if (key === "low") return "#6f9a82";
  return fallback;
}

export function sectorColor(sector: string): string {
  const key = present(sector);
  if (!key) return "#8b968e";
  const palette = ["#c9844a", "#6f9e8b", "#c4b06a", "#7d8fb3", "#b56d6d", "#8aa36a", "#b08968"];
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

export function activityColor(count: number, max: number, dark: boolean): string {
  if (!count) return dark ? "rgba(62, 78, 72, 0.72)" : "rgba(186, 196, 188, 0.9)";
  const t = Math.max(0.18, Math.min(1, count / Math.max(1, max)));
  if (dark) {
    return `rgba(${Math.round(92 + t * 120)}, ${Math.round(78 + t * 70)}, ${Math.round(42 + t * 20)}, ${0.55 + t * 0.35})`;
  }
  return `rgba(${Math.round(176 + t * 40)}, ${Math.round(132 - t * 20)}, ${Math.round(64 - t * 10)}, ${0.55 + t * 0.3})`;
}
