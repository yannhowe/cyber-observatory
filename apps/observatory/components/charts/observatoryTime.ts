import { msToDate } from "@/lib/time";
import type { FilterState } from "@/lib/types";

export type ShellClock = {
  from: string;
  to: string;
  asOf: string;
  playbackDate: string;
  playhead: string;
  timeMs: number;
  playing: boolean;
};

export function shellClock(filters: FilterState, timeMs: number, playing: boolean): ShellClock {
  const playhead = filters.playbackDate || filters.asOf || filters.to || msToDate(timeMs);
  return {
    from: filters.from,
    to: filters.to || playhead,
    asOf: filters.asOf || playhead,
    playbackDate: filters.playbackDate || playhead,
    playhead,
    timeMs,
    playing,
  };
}

export function industryValues(filters: FilterState) {
  return filters.industry.length ? filters.industry : filters.sectors;
}

export function locationValues(filters: FilterState) {
  return filters.location.length ? filters.location : filters.markets;
}

