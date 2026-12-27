"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CrawlSource } from "@/lib/types";

function statusLabel(status: CrawlSource["status"]) {
  if (status === "active") return "Active";
  if (status === "partial") return "Partial";
  return "Unavailable";
}

export function DirectorySourcesPanel({ sources }: { sources: CrawlSource[] }) {
  const [open, setOpen] = useState(false);
  const activeCount = sources.filter((source) => source.status === "active").length;

  if (sources.length === 0) return null;

  return (
    <div className="directory-sources">
      <button
        type="button"
        className="directory-sources-toggle"
        aria-expanded={open}
        aria-controls="directory-sources-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span>
          Sources we crawl ({activeCount} active)
        </span>
        <ChevronDown size={16} aria-hidden="true" className={open ? "is-open" : undefined} />
      </button>
      {open ? (
        <div id="directory-sources-panel" className="directory-sources-panel">
          <p className="muted directory-sources-note">
            Configured CERT, regulator, news, aggregator, and dataset endpoints, with the latest health-check status.
          </p>
          <div className="directory-sources-table-wrap">
            <table className="incident-table directory-sources-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Market</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>URL</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((source) => (
                  <tr key={source.id}>
                    <td>{source.name}</td>
                    <td>
                      <Badge variant="outline">{source.market}</Badge>
                    </td>
                    <td>{source.category}</td>
                    <td>
                      <span className={`directory-source-status is-${source.status}`}>{statusLabel(source.status)}</span>
                    </td>
                    <td>
                      <a className="evidence-link directory-url" href={source.url} target="_blank" rel="noreferrer">
                        {source.url}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="directory-sources-cards">
            {sources.map((source) => (
              <li key={`source-card-${source.id}`}>
                <div className="directory-source-card">
                  <div className="directory-source-card-head">
                    <strong>{source.name}</strong>
                    <Badge variant="outline">{source.market}</Badge>
                  </div>
                  <div className="directory-source-card-meta">
                    <span>{source.category}</span>
                    <span className={`directory-source-status is-${source.status}`}>{statusLabel(source.status)}</span>
                  </div>
                  <a className="evidence-link directory-url" href={source.url} target="_blank" rel="noreferrer">
                    {source.url}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
