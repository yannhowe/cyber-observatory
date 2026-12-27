import { applyFilters } from "@/lib/filters";
import { msToDate } from "@/lib/time";
import type { FilterState, Incident, ObservatoryData } from "@/lib/types";

export type ShellClock = {
  from: string;
  to: string;
  asOf: string;
  playbackDate: string;
  timeMs: number;
  playing: boolean;
  playhead: string;
};

export function readShellClock(filters: FilterState, timeMs: number, playing: boolean): ShellClock {
  const playhead = filters.playbackDate || filters.asOf || filters.to || msToDate(timeMs);
  return {
    from: filters.from,
    to: filters.to,
    asOf: filters.asOf,
    playbackDate: filters.playbackDate,
    timeMs,
    playing,
    playhead,
  };
}

export function latestIncident(incidents: Incident[], market?: string | null): Incident | null {
  const pool = market ? incidents.filter((incident) => incident.markets.includes(market)) : incidents;
  return [...pool].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id)).at(-1) ?? null;
}

export function useSpatialIncidents(
  data: ObservatoryData,
  filters: FilterState,
  timeMs: number,
  playing: boolean,
) {
  const clock = readShellClock(filters, timeMs, playing);
  const incidents = applyFilters(data.incidents, {
    ...filters,
    markets: filters.location.length ? filters.location : filters.markets,
    sectors: filters.industry.length ? filters.industry : filters.sectors,
    from: clock.from,
    to: clock.playhead || clock.to,
    asOf: clock.playhead || clock.asOf,
    playbackDate: clock.playhead || clock.playbackDate,
  });
  return { incidents, clock };
}
