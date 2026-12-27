"use client";

import { ExternalLink, X } from "lucide-react";
import { formatDate, severityLabel } from "@/lib/format";
import type { Incident } from "@/lib/types";

export function DetailDrawer({ incident, onClose }: { incident: Incident; onClose: () => void }) {
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div className="drawer-head">
          <h2 id="drawer-title">{incident.name}</h2>
          <button type="button" className="icon-btn" aria-label="Close detail" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="drawer-body">
          <p className="muted">
            {incident.markets.join(", ")} · {formatDate(incident.occurredAt)} · {incident.status}
          </p>
          <p>{incident.summary}</p>
          <p>
            <span className="sev" data-level={severityLabel(incident.severity)}>
              <i />
              Severity {severityLabel(incident.severity)}
            </span>
            {" · "}
            Confidence {incident.confidence || "unspecified"}
          </p>
          {incident.severityRationale && <p className="muted">{incident.severityRationale}</p>}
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
          {incident.citations.length === 0 &&
            incident.sources.map((source) => (
              <article key={source.url} className="source-card">
                <strong>{source.title}</strong>
                <p>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.publisher} <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </p>
              </article>
            ))}
        </div>
      </aside>
    </>
  );
}
