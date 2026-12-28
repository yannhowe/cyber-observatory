"use client";

import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDate } from "@/lib/format";
import { clampDateWindow, dateToMs, msToDate } from "@/lib/time";

function dayCount(min: string, max: string) {
  return Math.max(1, Math.round((dateToMs(max) - dateToMs(min)) / 86_400_000));
}

function dayIndex(min: string, value: string, days: number) {
  const index = Math.round((dateToMs(value) - dateToMs(min)) / 86_400_000);
  return Math.max(0, Math.min(days, index));
}

function dateFromIndex(min: string, index: number) {
  return msToDate(dateToMs(min) + index * 86_400_000);
}

export function TimeScrubber({
  min,
  max,
  from,
  to,
  onChange,
}: {
  min: string;
  max: string;
  from: string;
  to: string;
  onChange: (next: { from: string; to: string }) => void;
}) {
  const start = from || min;
  const end = to || max;
  const days = dayCount(min, max);
  const fromIndex = dayIndex(min, start, days);
  const toIndex = Math.max(fromIndex, dayIndex(min, end, days));

  function commit(nextFrom: string, nextTo: string, changed: "from" | "to") {
    onChange(clampDateWindow(nextFrom, nextTo, min, max, changed));
  }

  return (
    <div className="scrubber" data-from={start} data-to={end}>
      <div className="scrubber-dates">
        <label className="filter-field scrubber-date">
          <span>From</span>
          <Input
            type="date"
            value={start}
            min={min}
            max={end}
            aria-label="From date"
            onChange={(event) => commit(event.target.value || min, end, "from")}
          />
        </label>
        <label className="filter-field scrubber-date">
          <span>Through</span>
          <Input
            type="date"
            value={end}
            min={start}
            max={max}
            aria-label="Through date"
            onChange={(event) => commit(start, event.target.value || max, "to")}
          />
        </label>
      </div>
      <div className="scrubber-field">
        <span className="muted telemetry">
          Window {formatDate(start)} to {formatDate(end)}
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <Slider
              min={0}
              max={days}
              step={1}
              value={[fromIndex, toIndex]}
              aria-label="Date window"
              aria-valuetext={`${formatDate(start)} to ${formatDate(end)}`}
              onValueChange={(next) => {
                const nextFrom = dateFromIndex(min, next[0] ?? 0);
                const nextTo = dateFromIndex(min, next[1] ?? days);
                const changed = nextFrom !== start ? "from" : "to";
                commit(nextFrom, nextTo, changed);
              }}
            />
          </TooltipTrigger>
          <TooltipContent className="telemetry">
            {formatDate(start)} to {formatDate(end)}
          </TooltipContent>
        </Tooltip>
      </div>
      <span className="muted telemetry scrubber-span">
        {formatDate(min)} to {formatDate(max)}
      </span>
    </div>
  );
}
