"use client";

import { Pause, Play } from "lucide-react";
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
      <button
        type="button"
        className="icon-btn"
        aria-label={playing ? "Pause time playback" : "Play time window"}
        onClick={onTogglePlay}
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <label className="scrubber-field">
        <span className="muted">Window through {formatDate(value)}</span>
        <input
          type="range"
          min={0}
          max={days}
          value={index}
          aria-valuetext={formatDate(value)}
          onChange={(event) => {
            const next = new Date(Date.parse(`${min}T00:00:00Z`) + Number(event.target.value) * 86_400_000);
            onChange(next.toISOString().slice(0, 10));
          }}
        />
      </label>
      <span className="muted">
        {formatDate(min)} – {formatDate(max)}
      </span>
    </div>
  );
}
