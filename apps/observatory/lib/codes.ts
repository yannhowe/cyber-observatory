import type { Incident, ObservatoryMeta, PublicCodeRedirect } from "./types";

export function findIncident(
  incidents: Incident[],
  token: string,
  redirects: PublicCodeRedirect[] = [],
): Incident | null {
  const needle = token.trim();
  if (!needle) return null;
  const direct =
    incidents.find((incident) => incident.incidentCode === needle || incident.id === needle) ?? null;
  if (direct) return direct;
  const redirect = redirects.find(
    (row) => row.retiredCode === needle || row.retiredSlug === needle || row.retiredCode.toLowerCase() === needle.toLowerCase(),
  );
  if (!redirect) return null;
  return (
    incidents.find(
      (incident) => incident.incidentCode === redirect.survivorCode || incident.id === redirect.survivorSlug,
    ) ?? null
  );
}

export function incidentLookupToken(incident: Incident) {
  return incident.incidentCode || incident.id;
}

export function redirectsFromMeta(meta: ObservatoryMeta | undefined) {
  return meta?.redirects ?? [];
}
