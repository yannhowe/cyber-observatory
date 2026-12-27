import { incidentLookupToken } from "./codes";
import { actorKey } from "./directory";
import { organisationKey } from "./metrics";
import { defaultSession } from "./session";
import type { GraphNode, Incident, SessionState } from "./types";

export function organisationNodeId(org: { id?: string; name?: string }) {
  const id = String(org.id || "").trim();
  if (id) return `organisation:${id}`;
  const key = organisationKey(org);
  return key ? `organisation:${key.replace(/^name:/, "")}` : "";
}

export function entityKeyFromOrganisationNode(node: Pick<GraphNode, "id" | "label">) {
  const raw = node.id.replace(/^organisation:/, "");
  return organisationKey({ id: raw, name: node.label });
}

export function actorKeyFromNode(node: Pick<GraphNode, "id" | "label" | "meta">) {
  const labelled = String(node.meta?.actor ?? node.label ?? node.id.replace(/^actor:/, ""));
  return actorKey(labelled);
}

export function nodeIdForDrawer(session: SessionState, incidents: Incident[] = []): string {
  if (session.incidentId) {
    if (session.node.startsWith("incident:")) return session.node;
    const incident = incidents.find(
      (row) => row.incidentCode === session.incidentId || row.id === session.incidentId,
    );
    if (incident) return `incident:${incident.id}`;
  }
  if (session.groupKind === "company" && session.groupKey) {
    if (session.groupKey.startsWith("id:")) return `organisation:${session.groupKey.slice(3)}`;
    if (session.groupKey.startsWith("name:")) return `organisation:${session.groupKey.slice(5)}`;
    return `organisation:${session.groupKey}`;
  }
  if (session.groupKind === "adversary" && session.groupKey) return `actor:${session.groupKey}`;
  if (session.groupKind === "sector" && session.groupKey) return `sector:${session.groupKey}`;
  if (session.groupKind === "event" && session.groupKey) return `event:${session.groupKey}`;
  if (session.groupKind === "control" && session.groupKey) return `control:${session.groupKey}`;
  if (session.country) return `market:${session.country}`;
  return session.node;
}

export function applyGraphFocus(session: SessionState, node: GraphNode | null): SessionState {
  return {
    ...session,
    view: "graph",
    incidentId: "",
    country: "",
    groupKind: "",
    groupKey: "",
    slice: "",
    sliceTitle: "",
    lens: "evidence",
    node: node?.id ?? "",
  };
}

export function graphFocusSession(
  node: GraphNode | null,
  base: SessionState = { ...defaultSession(), view: "graph" },
) {
  return applyGraphFocus(base, node);
}

export function applyGraphExplore(
  session: SessionState,
  node: GraphNode | null,
  incidents: Incident[],
): SessionState {
  const next = applyGraphFocus(session, node);
  if (!node) return next;

  if (node.type === "market") {
    next.country = String(node.meta.code ?? node.id.replace(/^market:/, "")).toUpperCase();
    return next;
  }

  if (node.type === "incident") {
    const token = node.id.replace(/^incident:/, "");
    const incident =
      incidents.find((row) => row.id === token || row.incidentCode === token) ??
      incidents.find((row) => row.incidentCode === String(node.meta.incidentCode ?? ""));
    next.incidentId = incident ? incidentLookupToken(incident) : token;
    return next;
  }

  if (node.type === "organisation") {
    next.groupKind = "company";
    next.groupKey = entityKeyFromOrganisationNode(node);
    return next;
  }

  if (node.type === "actor") {
    next.groupKind = "adversary";
    next.groupKey = actorKeyFromNode(node);
    return next;
  }

  if (node.type === "sector") {
    next.groupKind = "sector";
    next.groupKey = String(node.meta.sector ?? node.label ?? node.id.replace(/^sector:/, ""));
    return next;
  }

  if (node.type === "eventType") {
    next.groupKind = "event";
    next.groupKey = String(node.label ?? node.id.replace(/^event:/, ""));
    return next;
  }

  if (node.type === "controlCategory") {
    next.groupKind = "control";
    next.groupKey = String(node.meta.category ?? node.id.replace(/^control:/, ""));
    return next;
  }

  return next;
}

export function graphExploreSession(
  node: GraphNode | null,
  incidents: Incident[],
  base: SessionState = { ...defaultSession(), view: "graph" },
) {
  return applyGraphExplore(base, node, incidents);
}

export function incidentsForSector(incidents: Incident[], sector: string) {
  const needle = sector.trim();
  if (!needle) return [];
  return incidents
    .filter((incident) => incident.sectors.includes(needle))
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt) || left.name.localeCompare(right.name));
}

export function incidentsForEventType(incidents: Incident[], eventType: string) {
  const needle = eventType.trim();
  if (!needle) return [];
  return incidents
    .filter((incident) => incident.eventTypes.includes(needle))
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt) || left.name.localeCompare(right.name));
}

export function incidentsForControlCategory(incidents: Incident[], category: string) {
  const needle = category.trim();
  if (!needle) return [];
  return incidents
    .filter((incident) => (incident.controlCategories ?? []).includes(needle))
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt) || left.name.localeCompare(right.name));
}

export function companyNameForKey(incidents: Incident[], key: string) {
  for (const incident of incidents) {
    for (const org of incident.organisations ?? []) {
      if (organisationKey(org) === key) return org.name.trim() || key;
    }
  }
  return key;
}

export function actorNameForKey(incidents: Incident[], key: string) {
  for (const incident of incidents) {
    for (const actor of incident.actors ?? []) {
      if (actorKey(actor) === key) return actor.trim() || key;
    }
  }
  return key;
}
