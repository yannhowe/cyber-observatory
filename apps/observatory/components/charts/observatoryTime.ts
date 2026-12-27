import type { FilterState } from "@/lib/types";

export const TIME_EVENT = "sena:observatory-time";
const STORAGE_KEY = "sena-observatory-time";

export type TimeWindow = {
  date: string;
  from: string;
  to: string;
  playing: boolean;
};

export type ExtendedFilters = FilterState & {
  from?: string;
  to?: string;
  asOf?: string;
  playbackDate?: string;
  industry?: string[];
  location?: string[];
  industries?: string[];
  locations?: string[];
};

type TimeListener = (windowState: TimeWindow) => void;

function emptyWindow(): TimeWindow {
  return { date: "", from: "", to: "", playing: false };
}

export function readStoredTime(): TimeWindow {
  if (typeof window === "undefined") return emptyWindow();
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyWindow();
    return { ...emptyWindow(), ...(JSON.parse(raw) as TimeWindow) };
  } catch {
    return emptyWindow();
  }
}

export function writeTime(next: TimeWindow) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(TIME_EVENT, { detail: next }));
}

export function subscribeTime(listener: TimeListener) {
  if (typeof window === "undefined") return () => undefined;
  const handler = (event: Event) => {
    listener((event as CustomEvent<TimeWindow>).detail ?? readStoredTime());
  };
  window.addEventListener(TIME_EVENT, handler);
  return () => window.removeEventListener(TIME_EVENT, handler);
}

export function timeFromFilters(filters: FilterState): Partial<TimeWindow> {
  const extra = filters as ExtendedFilters;
  return {
    date: extra.playbackDate || extra.asOf || "",
    from: extra.from || "",
    to: extra.to || extra.asOf || extra.playbackDate || "",
  };
}

export function inTimeWindow(occurredAt: string, windowState: TimeWindow) {
  if (!occurredAt) return !windowState.from && !windowState.to && !windowState.date;
  if (windowState.from && occurredAt < windowState.from) return false;
  if (windowState.to && occurredAt > windowState.to) return false;
  if (windowState.date && occurredAt > windowState.date) return false;
  return true;
}

export function industryValues(filters: FilterState) {
  const extra = filters as ExtendedFilters;
  return extra.industry?.length
    ? extra.industry
    : extra.industries?.length
      ? extra.industries
      : filters.sectors;
}

export function locationValues(filters: FilterState) {
  const extra = filters as ExtendedFilters;
  return extra.location?.length
    ? extra.location
    : extra.locations?.length
      ? extra.locations
      : filters.markets;
}
