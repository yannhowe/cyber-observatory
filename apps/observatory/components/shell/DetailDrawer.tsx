"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SlidingPills } from "@/components/motion/SlidingPills";
import { controlCategoryLabel, incidentControlCategories } from "@/lib/controlCategories";
import { visibleImpactNotes } from "@/lib/drawer-copy";
import { uniqueEvidenceLinks } from "@/lib/evidence";
import { formatDate, severityLabel } from "@/lib/format";
import { formatCount } from "@/lib/metrics";
import { marketBackLabel, marketIncidentCountLabel, marketListTitle } from "@/lib/market-list";
import type { Incident, Market, TechnicalDetails } from "@/lib/types";
import { AccountBrief } from "./AccountBrief";

const COMPACT_SHEET_QUERY = "(max-width: 639px), (max-height: 480px)";

function useCompactSheet() {
  const [compact, setCompact] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(COMPACT_SHEET_QUERY).matches : false,
  );

  useEffect(() => {
    const media = window.matchMedia(COMPACT_SHEET_QUERY);
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return compact;
}

function hasTechnicalBreakdown(details: TechnicalDetails | undefined, summary: string) {
  if (!details) return false;
  return Boolean(
    details.initialAccess ||
      details.attackVector ||
      details.malwareFamily ||
      details.ransomwareGroup ||
      details.exploitedCves.length ||
      details.cveEnrichment?.length ||
      details.mitreTechniques.length ||
      details.affectedSystems.length ||
      visibleImpactNotes(summary, details.impactNotes) ||
      details.postMortems.length,
  );
}

function TechnicalBreakdown({ details, summary }: { details: TechnicalDetails; summary: string }) {
  const impactNotes = visibleImpactNotes(summary, details.impactNotes);
  const rows: { label: string; value: string }[] = [];
  if (details.initialAccess) rows.push({ label: "Initial access", value: details.initialAccess });
  if (details.attackVector && details.attackVector !== details.initialAccess) {
    rows.push({ label: "Attack vector", value: details.attackVector });
  }
  if (details.malwareFamily) rows.push({ label: "Malware family", value: details.malwareFamily });
  if (details.ransomwareGroup) rows.push({ label: "Ransomware group", value: details.ransomwareGroup });
  if (details.exploitedCves.length) rows.push({ label: "Exploited CVEs", value: details.exploitedCves.join(", ") });
  for (const row of details.cveEnrichment ?? []) {
    const bits = [
      row.product || row.vendor,
      row.cvssScore != null ? `CVSS ${row.cvssScore}` : "",
      row.kevDate ? `KEV ${row.kevDate}` : "",
      row.epssScore != null ? `EPSS ${row.epssScore}${row.epssAsOf ? ` as of ${row.epssAsOf}` : ""}` : "",
    ].filter(Boolean);
    if (bits.length) rows.push({ label: `${row.id} lookup`, value: bits.join(" · ") });
  }
  if (details.affectedSystems.length) {
    rows.push({ label: "Affected systems", value: details.affectedSystems.join("; ") });
  }
  if (impactNotes) rows.push({ label: "Impact notes", value: impactNotes });

  return (
    <section className="drawer-section tech-breakdown" aria-label="Technical breakdown">
      <h3>Technical breakdown</h3>
      {rows.length > 0 && (
        <dl className="tech-grid">
          {rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {details.mitreTechniques.length > 0 && (
        <div className="tech-tags">
          <p className="muted">MITRE ATT&CK</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {details.mitreTechniques.map((term) => (
              <Badge key={term.id} variant="outline">
                {term.id} {term.label}
                {term.mode === "inferred" ? " · inferred" : ""}
              </Badge>
            ))}
          </div>
        </div>
      )}
      {details.postMortems.length > 0 && (
        <div className="tech-postmortems">
          <h3>Official post-mortems</h3>
          {details.postMortems.map((item) => (
            <article key={`${item.url}-${item.title}`} className="citation">
              <strong>{item.publisher || item.title}</strong>
              <p className="muted">{item.summary}</p>
              {item.url && (
                <a className="evidence-link" href={item.url} target="_blank" rel="noreferrer">
                  {item.title} <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function SourceArticles({ incident }: { incident: Incident }) {
  const links = uniqueEvidenceLinks(incident);

  return (
    <section className="drawer-section" aria-label="Source articles">
      <h3>Source articles</h3>
      {links.length === 0 && incident.citations.length === 0 && incident.sources.length === 0 && (
        <p className="muted">No citations are attached to this record.</p>
      )}
      {links.map((link) => (
        <a
          key={link.url}
          className="source-card source-card-link"
          href={link.url}
          target="_blank"
          rel="noreferrer"
        >
          <strong>
            {link.reportCode ? `${link.reportCode} · ` : ""}
            {link.publisher || link.title || link.url}
          </strong>
          {link.title && link.publisher && link.title !== link.publisher && <span className="muted">{link.title}</span>}
          <span className="evidence-link">
            {link.title || link.url} <ExternalLink size={12} aria-hidden="true" />
          </span>
        </a>
      ))}
      {incident.citations.length > 0 && (
        <>
          <h3>Evidence citations</h3>
          {incident.citations.map((citation) => (
            <article key={`${citation.url}-${citation.locator}-${citation.predicate}-${citation.value}`} className="citation">
              <strong>
                {citation.reportCode ? `${citation.reportCode} · ` : ""}
                {citation.locator}
              </strong>
              <p className="muted">
                {citation.predicate}: {citation.value}
              </p>
            </article>
          ))}
        </>
      )}
    </section>
  );
}

function IncidentFlyoutList({
  label,
  emptyLabel,
  incidents,
  onSelectIncident,
}: {
  label: string;
  emptyLabel: string;
  incidents: Incident[];
  onSelectIncident: (incident: Incident) => void;
}) {
  return (
    <ul className="market-incident-list box-border w-full min-w-0 max-w-full" aria-label={label}>
      {incidents.length === 0 && (
        <li>
          <p className="muted">{emptyLabel}</p>
        </li>
      )}
      {incidents.map((incident) => (
        <li key={incident.id} className="box-border w-full min-w-0 max-w-full">
          <button type="button" className="market-incident-row box-border w-full min-w-0 max-w-full" onClick={() => onSelectIncident(incident)}>
            <strong className="max-w-full break-words">{incident.name}</strong>
            <span className="market-incident-badges flex w-full min-w-0 max-w-full flex-wrap">
              {incident.incidentCode ? <Badge variant="secondary">{incident.incidentCode}</Badge> : null}
              <Badge variant="outline">{formatDate(incident.occurredAt)}</Badge>
              {(incident.sectors.length ? incident.sectors : ["unrecorded industry"]).map((sector) => (
                <Badge key={`industry-${incident.id}-${sector}`} variant="secondary">
                  {sector}
                </Badge>
              ))}
              {(incident.eventTypes.length ? incident.eventTypes : ["unrecorded type"]).map((eventType) => (
                <Badge key={`type-${incident.id}-${eventType}`} variant="outline">
                  {eventType}
                </Badge>
              ))}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function IncidentMetaPills({ incident }: { incident: Incident }) {
  return (
    <div className="drawer-meta" aria-label="Incident metadata">
      {incident.incidentCode ? <Badge variant="secondary">{incident.incidentCode}</Badge> : null}
      {incident.markets.map((market) => (
        <Badge key={market} variant="outline">
          {market}
        </Badge>
      ))}
      <Badge variant="outline">{formatDate(incident.occurredAt)}</Badge>
      {incident.status ? <Badge variant="outline">{incident.status}</Badge> : null}
    </div>
  );
}

export function DetailDrawer({
  incident,
  market,
  marketIncidents,
  group = null,
  incidents,
  shareUrl,
  lens = "evidence",
  onLensChange,
  onClose,
  onSelectPeer,
  onSelectMarketIncident,
  onBackToMarket,
}: {
  incident: Incident | null;
  market: Market | null;
  marketIncidents: Incident[];
  group?: { title: string; subtitle?: string; incidents: Incident[] } | null;
  incidents: Incident[];
  shareUrl: string;
  lens?: "evidence" | "brief";
  onLensChange?: (lens: "evidence" | "brief") => void;
  onClose: () => void;
  onSelectPeer: (incident: Incident) => void;
  onSelectMarketIncident: (incident: Incident) => void;
  onBackToMarket: () => void;
}) {
  const compact = useCompactSheet();
  const [tabState, setTabState] = useState<"evidence" | "brief">("evidence");
  const tab = onLensChange ? lens : tabState;
  const setTab = onLensChange ?? setTabState;
  const listName = group?.title || market?.name || market?.code || "";
  const listIncidents = group ? group.incidents : marketIncidents;
  const showingList = Boolean(group || market) && !incident;
  const showingBack = Boolean(incident && (group || market));
  const marketName = listName;
  const marketCount = listIncidents.length;
  const title = showingList ? marketListTitle(marketName, marketCount) : incident?.name || "Incident";
  const severity = incident ? severityLabel(incident.severity) : "";
  const listDescription = showingList
    ? group?.subtitle
      ? `${group.subtitle} ${marketIncidentCountLabel(marketCount)}.`
      : `Filtered published incidents for ${marketName}. ${marketIncidentCountLabel(marketCount)}.`
    : "";

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side={compact ? "bottom" : "right"}
        className={
          compact
            ? "drawer-sheet drawer-sheet-mobile box-border flex w-full min-w-0 max-h-[88dvh] flex-col gap-0 overflow-x-hidden rounded-t-2xl"
            : "drawer-sheet drawer-sheet-desktop box-border flex h-full w-full min-w-0 flex-col gap-0 overflow-x-hidden sm:max-w-md"
        }
      >
        {compact ? <div className="drawer-handle" aria-hidden="true" /> : null}
        <SheetHeader className="drawer-header sticky top-0 z-10 min-w-0 max-w-full border-b border-[var(--line)] bg-popover">
          {showingBack && (
            <Button type="button" variant="ghost" size="sm" className="market-back" onClick={onBackToMarket}>
              <ArrowLeft data-icon="inline-start" />
              {marketBackLabel(marketName, marketCount)}
            </Button>
          )}
          <SheetTitle className="min-w-0 max-w-full break-words pr-12">{title}</SheetTitle>
          {showingList ? (
            <SheetDescription className="min-w-0 max-w-full break-words pr-12">{listDescription}</SheetDescription>
          ) : incident ? (
            <>
              <SheetDescription className="sr-only">
                {incident.incidentCode ? `${incident.incidentCode}. ` : ""}
                Recorded markets, date, and status for {incident.name}.
              </SheetDescription>
              <IncidentMetaPills incident={incident} />
            </>
          ) : null}
        </SheetHeader>
        {showingList ? (
          <ScrollArea className="drawer-scroll min-h-0 w-full min-w-0 max-w-full flex-1 px-4">
            <div className="drawer-body box-border w-full min-w-0 max-w-full pt-3">
              <IncidentFlyoutList
                label={`${marketName} incidents`}
                emptyLabel={`No filtered incidents are recorded for ${marketName}.`}
                incidents={listIncidents}
                onSelectIncident={onSelectMarketIncident}
              />
            </div>
          </ScrollArea>
        ) : incident ? (
          <Tabs value={tab} onValueChange={(value) => setTab(value as "evidence" | "brief")} className="flex min-h-0 min-w-0 w-full max-w-full flex-1 flex-col">
            <div className="drawer-tabs px-4 pt-3">
              <SlidingPills activeKey={tab} className="drawer-tabs-pills">
                <TabsList className="h-11 w-full" aria-label="Drawer lenses">
                  <TabsTrigger value="evidence" className="min-h-10 flex-1 px-3">
                    Evidence
                  </TabsTrigger>
                  <TabsTrigger value="brief" className="min-h-10 flex-1 px-3">
                    Record
                  </TabsTrigger>
                </TabsList>
              </SlidingPills>
            </div>
            <ScrollArea className="drawer-scroll min-h-0 w-full min-w-0 max-w-full flex-1 px-4">
              <TabsContent value="evidence" className="drawer-body box-border min-w-0 max-w-full pt-3">
                <section className="drawer-section" aria-label="Summary">
                  <h3>Summary</h3>
                  <p className="break-words">{incident.summary}</p>
                  {typeof incident.affectedIndividuals === "number" && incident.affectedIndividuals > 0 ? (
                    <p className="mt-3">
                      Reported affected individuals: {formatCount(incident.affectedIndividuals)}
                      {incident.affectedIndividualsNote ? ` (${incident.affectedIndividualsNote})` : ""}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {incident.severity ? (
                      <Badge variant="outline" className="sev" data-level={severity}>
                        <i />
                        Severity {severity}
                      </Badge>
                    ) : null}
                    {incident.actors.map((actor) => (
                      <Badge key={actor} variant="outline">
                        Actor {actor}
                      </Badge>
                    ))}
                  </div>
                  {incident.severityRationale ? <p className="muted mt-3">{incident.severityRationale}</p> : null}
                </section>
                <section className="drawer-section" aria-label="Control category">
                  <h3>Control category</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {incidentControlCategories(incident.controlCategories).length ? (
                      incidentControlCategories(incident.controlCategories).map((id) => (
                        <Badge key={id} variant="outline">
                          {controlCategoryLabel(id)}
                        </Badge>
                      ))
                    ) : (
                      <Badge variant="outline">Unclassified</Badge>
                    )}
                  </div>
                </section>
                {hasTechnicalBreakdown(incident.technicalDetails, incident.summary) && (
                  <TechnicalBreakdown details={incident.technicalDetails} summary={incident.summary} />
                )}
                <SourceArticles incident={incident} />
              </TabsContent>
              <TabsContent value="brief" className="drawer-body box-border min-w-0 max-w-full pt-3">
                <AccountBrief
                  incident={incident}
                  incidents={incidents}
                  shareUrl={shareUrl}
                  onSelectPeer={onSelectPeer}
                />
              </TabsContent>
            </ScrollArea>
          </Tabs>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
