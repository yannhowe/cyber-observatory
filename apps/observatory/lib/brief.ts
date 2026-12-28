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
  const industry = incident.sectors.join(", ") || "unrecorded";
  const events = incident.eventTypes.join(", ") || "unrecorded";
  const points = [`Industry: ${industry}. Event type: ${events}.`, incident.summary];
  if (incident.actors.length === 0) {
    points.push("No actor recorded.");
  } else {
    points.push(`Actors: ${incident.actors.join(", ")}.`);
  }
  if (incident.taxonomy.length === 0) {
    points.push("No technique recorded.");
  } else {
    points.push(
      `Techniques: ${incident.taxonomy
        .map((term) => `${term.id} ${term.label}${term.mode === "inferred" ? " (inferred)" : ""}`)
        .join("; ")}.`,
    );
  }
  if (incident.technicalDetails?.initialAccess) {
    points.push(`Initial access: ${incident.technicalDetails.initialAccess}.`);
  }
  return points;
}
