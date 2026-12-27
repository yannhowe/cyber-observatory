"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate, severityLabel } from "@/lib/format";
import type { Baseline, Incident, Persona } from "@/lib/types";
import { AccountBrief } from "./AccountBrief";

export function DetailDrawer({
  incident,
  incidents,
  persona,
  baseline,
  shareUrl,
  onClose,
  onSelectPeer,
}: {
  incident: Incident;
  incidents: Incident[];
  persona: Persona;
  baseline: Baseline;
  shareUrl: string;
  onClose: () => void;
  onSelectPeer: (incident: Incident) => void;
}) {
  const [tab, setTab] = useState<"evidence" | "brief">(persona === "analyst" ? "evidence" : "brief");
  const severity = severityLabel(incident.severity);

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b border-[var(--line)]">
          <SheetTitle>{incident.name}</SheetTitle>
          <SheetDescription>
            Evidence drawer and Cloud SE Account Threat Brief for the selected disclosure.
          </SheetDescription>
        </SheetHeader>
        <Tabs value={tab} onValueChange={(value) => setTab(value as "evidence" | "brief")} className="min-h-0 flex-1">
          <TabsList variant="line" className="mx-4 mt-3" aria-label="Drawer lenses">
            <TabsTrigger value="evidence">Evidence</TabsTrigger>
            <TabsTrigger value="brief">Account brief</TabsTrigger>
          </TabsList>
          <ScrollArea className="h-[calc(100vh-9.5rem)] px-4 pb-6">
            <TabsContent value="evidence" className="pt-3">
              <p className="muted telemetry">
                {incident.markets.join(", ")} · {formatDate(incident.occurredAt)} · {incident.status}
              </p>
              <p className="mt-3">{incident.summary}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="sev" data-level={severity}>
                  <i />
                  Severity {severity}
                </Badge>
                <Badge variant="secondary">Confidence {incident.confidence || "unspecified"}</Badge>
              </div>
              {incident.severityRationale && <p className="muted mt-3">{incident.severityRationale}</p>}
              <Separator className="my-4" />
              <h3>Evidence citations</h3>
              {incident.citations.length === 0 && incident.sources.length === 0 && (
                <p className="muted">No citations are attached to this record.</p>
              )}
              {incident.citations.map((citation) => (
                <article key={`${citation.url}-${citation.locator}`} className="citation">
                  <strong>{citation.locator}</strong>
                  <p className="muted">
                    {citation.predicate}: {citation.value}
                  </p>
                  {citation.url && (
                    <a href={citation.url} target="_blank" rel="noreferrer">
                      {citation.publisher || citation.title} <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  )}
                </article>
              ))}
            </TabsContent>
            <TabsContent value="brief" className="pt-3">
              <AccountBrief
                incident={incident}
                incidents={incidents}
                persona={persona}
                baseline={baseline}
                shareUrl={shareUrl}
                onSelectPeer={onSelectPeer}
              />
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
