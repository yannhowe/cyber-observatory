"use client";

import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyAction } from "@/components/motion/CopyAction";
import { Separator } from "@/components/ui/separator";
import { relatedIncidents, talkingPoints } from "@/lib/brief";
import { uniqueEvidenceLinks } from "@/lib/evidence";
import { formatDate } from "@/lib/format";
import { formatCount } from "@/lib/metrics";
import type { Incident } from "@/lib/types";

export function AccountBrief({
  incident,
  incidents,
  shareUrl,
  onSelectPeer,
}: {
  incident: Incident;
  incidents: Incident[];
  shareUrl: string;
  onSelectPeer: (incident: Incident) => void;
}) {
  const related = relatedIncidents(incident, incidents);
  const points = talkingPoints(incident);
  const links = uniqueEvidenceLinks(incident);

  return (
    <section className="brief-panel" aria-label="Incident record">
      <h3>Incident record</h3>
      <p className="telemetry">{incident.incidentCode}</p>
      <p className="muted">
        {related.length} other recorded incidents share this industry
      </p>
      {typeof incident.affectedIndividuals === "number" && incident.affectedIndividuals > 0 ? (
        <p>
          Reported affected individuals: {formatCount(incident.affectedIndividuals)}
          {incident.affectedIndividualsNote ? ` (${incident.affectedIndividualsNote})` : ""}
        </p>
      ) : null}
      <ul className="talking-points">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <Separator className="my-3" />
      <h3>Source articles</h3>
      {links.length === 0 && <p className="muted">No source article URLs are attached to this record.</p>}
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
          <span className="evidence-link">
            {link.title || link.url} <ExternalLink size={12} aria-hidden="true" />
          </span>
        </a>
      ))}
      <Separator className="my-3" />
      <h3>Related incidents</h3>
      {related.length === 0 && <p className="muted">No other recorded incidents share this industry.</p>}
      <ul className="peer-list">
        {related.map((peer) => (
          <li key={peer.id}>
            <Button type="button" variant="link" className="h-auto px-0" onClick={() => onSelectPeer(peer)}>
              {peer.name}
            </Button>
            <span className="muted telemetry">
              · {peer.sectors.join(", ")} · {formatDate(peer.occurredAt)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <CopyAction
          value={shareUrl}
          idleLabel="Copy shareable link"
          doneLabel="Link copied"
          confetti
        />
      </div>
    </section>
  );
}
