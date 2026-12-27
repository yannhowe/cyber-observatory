"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ResetAction } from "@/components/motion/ResetAction";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CONTROL_CATEGORIES, UNCLASSIFIED_CONTROL, controlCategoryLabel } from "@/lib/controlCategories";
import type { FilterState } from "@/lib/types";

type Facets = {
  markets: string[];
  sectors: string[];
  eventTypes: string[];
  controlCategories: string[];
};

export function secondaryFilterCount(filters: FilterState) {
  return (filters.eventTypes?.length ?? 0) + (filters.controlCategories?.length ?? 0);
}

export function FilterRail({
  open,
  onOpenChange,
  filters,
  facets,
  onToggle,
  onClear,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: FilterState;
  facets: Facets;
  onToggle: (key: "eventTypes" | "controlCategories", value: string) => void;
  onClear: () => void;
}) {
  const controlValues = [
    ...CONTROL_CATEGORIES.map((row) => row.id).filter((id) => facets.controlCategories.includes(id)),
    ...(facets.controlCategories.includes(UNCLASSIFIED_CONTROL) ? [UNCLASSIFIED_CONTROL] : []),
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent id="more-filters-drawer" side="left" className="filter-rail filter-drawer" showCloseButton>
        <SheetHeader className="filter-drawer-head">
          <SheetTitle>More filters</SheetTitle>
          <SheetDescription>
            Refine the current view with control category and event type.
          </SheetDescription>
        </SheetHeader>
        <ScrollArea className="filter-drawer-body">
          <FacetGroup
            title="Control category"
            values={controlValues}
            selected={filters.controlCategories}
            labelFor={controlCategoryLabel}
            onToggle={(value) => onToggle("controlCategories", value)}
          />
          <Separator className="my-3" />
          <FacetGroup
            title="Event type"
            values={facets.eventTypes}
            selected={filters.eventTypes}
            onToggle={(value) => onToggle("eventTypes", value)}
          />
          <ResetAction className="mt-2" onReset={onClear} />
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

function FacetGroup({
  title,
  values,
  selected,
  onToggle,
  labelFor,
}: {
  title: string;
  values: string[];
  selected: string[];
  onToggle: (value: string) => void;
  labelFor?: (value: string) => string;
}) {
  return (
    <div className="filter-group">
      <h3>{title}</h3>
      <div className="chip-row">
        {values.map((value) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={selected.includes(value) ? "default" : "outline"}
            aria-pressed={selected.includes(value)}
            className="chip"
            onClick={() => onToggle(value)}
          >
            {labelFor ? labelFor(value) : value}
          </Button>
        ))}
        {!values.length && <Badge variant="outline">None recorded</Badge>}
      </div>
    </div>
  );
}
