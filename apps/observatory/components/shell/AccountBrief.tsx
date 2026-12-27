"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { peerIncidents, talkingPoints } from "@/lib/brief";
import { formatDate } from "@/lib/format";
import type { Baseline, Incident, Persona } from "@/lib/types";

export function AccountBrief({
  incident,
  incidents,
  persona,
  baseline,
  shareUrl,
  onSelectPeer,
}: {
  incident: Incident;
  incidents: Incident[];
  persona: Persona;
  baseline: Baseline;
  shareUrl: string;
  onSelectPeer: (incident: Incident) => void;
}) {
  const [copied, setCopied] = useState(false);
  const peers = peerIncidents(incident, incidents, baseline);
  const points = talkingPoints(incident, persona);

  return (
    <section className="brief-panel" aria-label="Account threat brief">
      <h3>Account threat brief</h3>
      <p className="muted">
        {baseline === "peer" ? "Peer industry baseline" : "Global baseline"} · {peers.length} comparable records
      </p>
      <ul className="talking-points">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <Separator className="my-3" />
      <h3>Peer summary</h3>
      {peers.length === 0 && <p className="muted">No peer records share this industry in the current window.</p>}
      <ul className="peer-list">
        {peers.map((peer) => (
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
