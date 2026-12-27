import type { Incident } from "./types";

export function organisationKey(org: { id?: string; name?: string }) {
  const id = String(org.id || "")
    .trim()
    .toLowerCase();
  if (id) return `id:${id}`;
  const name = String(org.name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  return name ? `name:${name}` : "";
}

export function uniqueVictimOrganisations(incidents: Incident[]) {
  const keys = new Set<string>();
  for (const incident of incidents) {
    for (const org of incident.organisations ?? []) {
      const key = organisationKey(org);
      if (key) keys.add(key);
    }
  }
  return keys.size;
}

export function reportedAffectedIndividuals(incidents: Incident[]) {
  let sum = 0;
  let reported = 0;
  for (const incident of incidents) {
    const value = incident.affectedIndividuals;
    if (typeof value === "number" && Number.isInteger(value) && value > 0) {
      sum += value;
      reported += 1;
    }
  }
  return {
    sum,
    reported,
    total: incidents.length,
  };
}

export function formatCount(value: number) {
  return new Intl.NumberFormat("en-GB").format(value);
}
