"use client";

import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDate } from "@/lib/format";

export function TimeScrubber({
  min,
  max,
  value,
  playing,
  onChange,
  onTogglePlay,
}: {
  min: string;
  max: string;
  value: string;
  playing: boolean;
  onChange: (value: string) => void;
  onTogglePlay: () => void;
}) {
  const days = Math.max(1, Math.round((Date.parse(`${max}T00:00:00Z`) - Date.parse(`${min}T00:00:00Z`)) / 86_400_000));
  const index = Math.max(
    0,
    Math.round((Date.parse(`${value}T00:00:00Z`) - Date.parse(`${min}T00:00:00Z`)) / 86_400_000),
  );

  return (
    <div className="scrubber">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={playing ? "Pause time playback" : "Play time window"}
            onClick={onTogglePlay}
          >
            {playing ? <Pause /> : <Play />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{playing ? "Pause playback" : "Play the disclosure window"}</TooltipContent>
      </Tooltip>
      <div className="scrubber-field">
        <span className="muted telemetry">Window through {formatDate(value)}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <Slider
              min={0}
              max={days}
              step={1}
              value={[index]}
              aria-label="Playback date"
              aria-valuetext={formatDate(value)}
              onValueChange={(next) => {
                const day = next[0] ?? 0;
                const date = new Date(Date.parse(`${min}T00:00:00Z`) + day * 86_400_000);
                onChange(date.toISOString().slice(0, 10));
              }}
            />
          </TooltipTrigger>
          <TooltipContent className="telemetry">{formatDate(value)}</TooltipContent>
        </Tooltip>
      </div>
      <span className="muted telemetry">
        {formatDate(min)} – {formatDate(max)}
      </span>
    </div>
  );
}
