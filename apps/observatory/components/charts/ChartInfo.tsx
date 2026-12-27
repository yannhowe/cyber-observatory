"use client";

import { Info } from "lucide-react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function ChartInfo({ title, copy }: { title: string; copy: string }) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <Popover open={pinned} onOpenChange={setPinned}>
      <Tooltip open={!pinned && hovered} onOpenChange={setHovered}>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="chart-info"
              aria-label={`About ${title}`}
              aria-expanded={pinned}
            >
              <Info aria-hidden="true" />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent
          side="top"
          sideOffset={8}
          collisionPadding={12}
          className="chart-info-copy"
        >
          {copy}
        </TooltipContent>
      </Tooltip>
      <PopoverContent
        align="start"
        side="bottom"
        sideOffset={8}
        collisionPadding={12}
        className="chart-info-panel"
      >
        {copy}
      </PopoverContent>
    </Popover>
  );
}
