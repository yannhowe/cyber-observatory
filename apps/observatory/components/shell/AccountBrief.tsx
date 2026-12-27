"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { relatedIncidents, talkingPoints } from "@/lib/brief";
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
  const [copied, setCopied] = useState(false);
  const related = relatedIncidents(incident, incidents);
  const points = talkingPoints(incident);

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
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(shareUrl);
            setCopied(true);
          }}
        >
          <Link2 data-icon="inline-start" />
          {copied ? "Link copied" : "Copy shareable link"}
        </Button>
        {copied && <Badge variant="secondary">Copied</Badge>}
      </div>
    </section>
  );
}
