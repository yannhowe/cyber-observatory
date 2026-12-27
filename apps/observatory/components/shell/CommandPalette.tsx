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
  onView: (view: PresetView) => void;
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
          <CommandItem onSelect={() => onView("map")}>Map</CommandItem>
          <CommandItem onSelect={() => onView("brief")}>Record</CommandItem>
          <CommandItem onSelect={() => onView("explorer")}>Incidents</CommandItem>
          <CommandItem onSelect={() => onView("graph")}>Graph</CommandItem>
          <CommandItem onSelect={() => onView("directory")}>Directory</CommandItem>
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
              value={`${incident.incidentCode} ${incident.name} ${incident.markets.join(" ")} ${incident.sectors.join(" ")} ${incident.sources.map((source) => source.reportCode).join(" ")}`}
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
