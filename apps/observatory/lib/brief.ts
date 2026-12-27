import type { Baseline, Incident, Persona } from "./types";

export function peerIncidents(incident: Incident, incidents: Incident[], baseline: Baseline) {
  if (baseline === "global") {
    return incidents.filter((row) => row.id !== incident.id);
  }
  const sectors = new Set(incident.sectors);
  return incidents.filter(
    (row) => row.id !== incident.id && row.sectors.some((sector) => sectors.has(sector)),
  );
}

export function talkingPoints(incident: Incident, persona: Persona) {
  const markets = incident.markets.join(", ") || "an unrecorded market";
  const industry = incident.sectors.join(", ") || "an unrecorded industry";
  const events = incident.eventTypes.join(", ") || "an unrecorded event type";
  const sources = incident.sources.map((source) => source.publisher).filter(Boolean);
  const points = [
    `${incident.name} is recorded in ${markets} on ${incident.occurredAt}.`,
    `Industry: ${industry}. Event type: ${events}. Status: ${incident.status || "unrecorded"}.`,
    incident.summary,
  ];
  if (incident.actors.length === 0) {
    points.push("No actor attribution is recorded for this disclosure.");
  } else {
    points.push(`Recorded actors: ${incident.actors.join(", ")}.`);
  }
  if (incident.taxonomy.length === 0) {
    points.push("No technique or taxonomy coding is recorded.");
  } else {
    points.push(
      `Recorded techniques: ${incident.taxonomy
        .map((term) => `${term.id} ${term.label}${term.mode === "inferred" ? " (inferred)" : ""}`)
        .join("; ")}.`,
    );
  }
  if (incident.technicalDetails?.initialAccess) {
    points.push(`Recorded initial access: ${incident.technicalDetails.initialAccess}.`);
  }
  if (sources.length) {
    points.push(`Cited public sources: ${sources.join(", ")}.`);
  }
  if (persona === "customer") {
    points.push("This brief uses only published statements. It is not an attack-rate or exposure score.");
  }
  if (persona === "cloud-se") {
    points.push("Use the cited statements in a customer conversation. Do not add unrecorded techniques or vendors.");
  }
  return points;
}
