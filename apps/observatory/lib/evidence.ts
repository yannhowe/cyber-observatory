import type { Incident } from "./types";

export type EvidenceLink = {
  url: string;
  title: string;
  publisher: string;
  reportCode: string;
  kind: "citation" | "source";
  locator: string;
  predicate: string;
  value: string;
};

function trimUrl(url: string | undefined) {
  return (url || "").trim();
}

/** Unique article URLs from citations first, then sources. Report codes stay with the surviving URL. */
export function uniqueEvidenceLinks(incident: Pick<Incident, "citations" | "sources">): EvidenceLink[] {
  const seen = new Set<string>();
  const links: EvidenceLink[] = [];

  for (const citation of incident.citations ?? []) {
    const url = trimUrl(citation.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    links.push({
      url,
      title: citation.title,
      publisher: citation.publisher,
      reportCode: citation.reportCode || "",
      kind: "citation",
      locator: citation.locator,
      predicate: citation.predicate,
      value: citation.value,
    });
  }

  for (const source of incident.sources ?? []) {
    const url = trimUrl(source.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    links.push({
      url,
      title: source.title,
      publisher: source.publisher,
      reportCode: source.reportCode || "",
      kind: "source",
      locator: "",
      predicate: "",
      value: "",
    });
  }

  return links;
}
