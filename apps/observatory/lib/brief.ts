import type { Incident } from "./types";

export function relatedIncidents(incident: Incident, incidents: Incident[]) {
  const sectors = new Set(incident.sectors);
  if (!sectors.size) {
    return incidents.filter((row) => row.id !== incident.id).slice(0, 12);
  }
  return incidents
    .filter((row) => row.id !== incident.id && row.sectors.some((sector) => sectors.has(sector)))
    .slice(0, 12);
}

export function talkingPoints(incident: Incident) {
  const markets = incident.markets.join(", ") || "an unrecorded market";
  const industry = incident.sectors.join(", ") || "an unrecorded industry";
  const events = incident.eventTypes.join(", ") || "an unrecorded event type";
  const sources = incident.sources.map((source) => source.publisher).filter(Boolean);
  const points = [
    `${incident.incidentCode}: ${incident.name} is recorded in ${markets} on ${incident.occurredAt}.`,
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
  if (typeof incident.affectedIndividuals === "number" && incident.affectedIndividuals > 0) {
    const note = incident.affectedIndividualsNote ? ` (${incident.affectedIndividualsNote})` : "";
    points.push(`Reported affected individuals: ${incident.affectedIndividuals}${note}.`);
  }
  if (sources.length) {
    points.push(`Cited public sources: ${sources.join(", ")}.`);
  }
  points.push("This record uses only published statements and cited sources.");
  return points;
}
