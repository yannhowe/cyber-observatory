"use client";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { paletteIncidentKeywords, paletteIncidentValue } from "@/lib/search";
import type { Incident, PresetView } from "@/lib/types";

export function CommandPalette({
  open,
  incidents,
  onClose,
  onView,
  onIncident,
  onClearFilters,
  onToggleTheme,
}: {
  open: boolean;
  incidents: Incident[];
  onClose: () => void;
  onView: (view: PresetView | "analytics") => void;
  onIncident: (incident: Incident) => void;
  onClearFilters: () => void;
  onToggleTheme: () => void;
}) {
  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Command palette"
      description="Jump to a view or incident"
      className="max-w-xl"
    >
      <CommandInput placeholder="Jump to a view or incident" />
      <CommandList>
        <CommandEmpty className="command-empty-shake">No matching view or incident.</CommandEmpty>
        <CommandGroup heading="Views">
          <CommandItem onSelect={() => onView("overview")}>Overview</CommandItem>
          <CommandItem onSelect={() => onView("graph")}>Graph</CommandItem>
          <CommandItem onSelect={() => onView("directory")}>Directory</CommandItem>
          <CommandItem onSelect={() => onView("analytics")}>Analytics</CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Actions">
          <CommandItem onSelect={onClearFilters}>Reset all filters</CommandItem>
          <CommandItem onSelect={onToggleTheme}>Toggle light and dark theme</CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Incidents">
          {incidents.map((incident) => (
            <CommandItem
              key={incident.id}
              value={paletteIncidentValue(incident)}
              keywords={paletteIncidentKeywords(incident)}
              onSelect={() => onIncident(incident)}
            >
              {incident.incidentCode} · {incident.name}
              <span className="ml-auto text-xs text-muted-foreground telemetry">{incident.markets.join(", ")}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
