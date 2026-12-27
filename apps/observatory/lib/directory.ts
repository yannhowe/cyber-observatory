import { controlCategoryLabel, incidentControlCategories } from "./controlCategories";
import { organisationKey } from "./metrics";
import type { Incident } from "./types";

export type DirectoryTab = "incidents" | "companies" | "adversaries" | "reports";
export type SortDirection = "asc" | "desc";

export const DIRECTORY_TABS: { id: DirectoryTab; label: string }[] = [
  { id: "incidents", label: "Incidents" },
  { id: "companies", label: "Companies" },
  { id: "adversaries", label: "Adversaries" },
  { id: "reports", label: "Source Reports" },
];

export type IncidentDirectoryRow = {
  id: string;
  incidentCode: string;
  date: string;
  victimOrg: string;
  markets: string;
  industry: string;
  eventType: string;
  controlCategories: string;
  affectedIndividuals: number | null;
  incident: Incident;
};

export type CompanyDirectoryRow = {
  key: string;
  name: string;
  incidentCount: number;
  markets: string;
  industries: string;
  latestDate: string;
  affectedIndividuals: number | null;
  incidentIds: string[];
};

export type AdversaryDirectoryRow = {
  key: string;
  name: string;
  incidentCount: number;
  markets: string;
  industries: string;
  latestDate: string;
  incidentIds: string[];
};

export type ReportDirectoryRow = {
  id: string;
  reportCode: string;
  outlet: string;
  date: string;
  incidentCode: string;
  incidentTitle: string;
  url: string;
  incident: Incident;
};

function uniqueSorted(values: Array<string | null | undefined>) {
  return [...new Set(values.map((value) => String(value || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function joinList(values: string[]) {
  return uniqueSorted(values).join(", ");
}

function recordedCount(value: number | null | undefined) {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function sumRecorded(values: Array<number | null | undefined>) {
  let sum = 0;
  let reported = 0;
  for (const value of values) {
    const count = recordedCount(value);
    if (count == null) continue;
    sum += count;
    reported += 1;
  }
  return reported ? sum : null;
}

function latestDate(incidents: Incident[]) {
  return incidents.map((incident) => incident.occurredAt).filter(Boolean).sort().at(-1) ?? "";
}

function controlLabels(incident: Incident) {
  const recorded = incidentControlCategories(incident.controlCategories);
  return recorded.length ? recorded.map((id) => controlCategoryLabel(id)).join(", ") : "Unclassified";
}

function victimOrgNames(incident: Incident) {
  const names = (incident.organisations ?? []).map((org) => org.name.trim()).filter(Boolean);
  return names.length ? uniqueSorted(names).join(", ") : "—";
}

export function actorKey(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function byLatest(incidents: Incident[]) {
  return [...incidents].sort(
    (left, right) =>
      right.occurredAt.localeCompare(left.occurredAt) || left.name.localeCompare(right.name) || left.id.localeCompare(right.id),
  );
}

export function incidentsForOrganisation(incidents: Incident[], key: string) {
  if (!key) return [];
  return byLatest(incidents.filter((incident) => (incident.organisations ?? []).some((org) => organisationKey(org) === key)));
}

export function incidentsForActor(incidents: Incident[], key: string) {
  if (!key) return [];
  return byLatest(incidents.filter((incident) => (incident.actors ?? []).some((actor) => actorKey(actor) === key)));
}

export function buildIncidentRows(incidents: Incident[]): IncidentDirectoryRow[] {
  return incidents.map((incident) => ({
    id: incident.id,
    incidentCode: incident.incidentCode || incident.id,
    date: incident.occurredAt,
    victimOrg: victimOrgNames(incident),
    markets: incident.markets.join(", "),
    industry: incident.sectors.join(", "),
    eventType: incident.eventTypes.join(", "),
    controlCategories: controlLabels(incident),
    affectedIndividuals: recordedCount(incident.affectedIndividuals),
    incident,
  }));
}

export function buildCompanyRows(incidents: Incident[]): CompanyDirectoryRow[] {
  const groups = new Map<string, { name: string; incidents: Incident[] }>();
  for (const incident of incidents) {
    for (const org of incident.organisations ?? []) {
      const key = organisationKey(org);
      if (!key) continue;
      const current = groups.get(key);
      if (current) {
        if (!current.incidents.some((row) => row.id === incident.id)) current.incidents.push(incident);
        if (!current.name && org.name.trim()) current.name = org.name.trim();
      } else {
        groups.set(key, { name: org.name.trim() || key, incidents: [incident] });
      }
    }
  }
  return [...groups.entries()].map(([key, group]) => {
    const linked = group.incidents;
    const industries = uniqueSorted([
      ...linked.flatMap((incident) => incident.sectors),
      ...linked.flatMap((incident) =>
        (incident.organisations ?? [])
          .filter((org) => organisationKey(org) === key)
          .map((org) => org.sector),
      ),
    ]);
    return {
      key,
      name: group.name,
      incidentCount: linked.length,
      markets: joinList(linked.flatMap((incident) => incident.markets)),
      industries: industries.join(", "),
      latestDate: latestDate(linked),
      affectedIndividuals: sumRecorded(linked.map((incident) => incident.affectedIndividuals)),
      incidentIds: linked.map((incident) => incident.id),
    };
  });
}

export function buildAdversaryRows(incidents: Incident[]): AdversaryDirectoryRow[] {
  const groups = new Map<string, { name: string; incidents: Incident[] }>();
  for (const incident of incidents) {
    const seen = new Set<string>();
    for (const actor of incident.actors ?? []) {
      const key = actorKey(actor);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const current = groups.get(key);
      if (current) current.incidents.push(incident);
      else groups.set(key, { name: actor.trim(), incidents: [incident] });
    }
  }
  return [...groups.entries()].map(([key, group]) => ({
    key,
    name: group.name,
    incidentCount: group.incidents.length,
    markets: joinList(group.incidents.flatMap((incident) => incident.markets)),
    industries: joinList(group.incidents.flatMap((incident) => incident.sectors)),
    latestDate: latestDate(group.incidents),
    incidentIds: group.incidents.map((incident) => incident.id),
  }));
}

function reportIdentity(code: string, url: string) {
  const reportCode = code.trim();
  if (reportCode) return reportCode;
  return url.trim();
}

export function buildReportRows(incidents: Incident[]): ReportDirectoryRow[] {
  const rows: ReportDirectoryRow[] = [];
  for (const incident of incidents) {
    const seen = new Set<string>();
    const entries = [
      ...(incident.citations ?? []).map((item) => ({
        reportCode: item.reportCode || "",
        outlet: item.publisher || "",
        title: item.title || "",
        url: (item.url || "").trim(),
      })),
      ...(incident.sources ?? []).map((item) => ({
        reportCode: item.reportCode || "",
        outlet: item.publisher || "",
        title: item.title || "",
        url: (item.url || "").trim(),
      })),
    ];
    for (const entry of entries) {
      const identity = reportIdentity(entry.reportCode, entry.url);
      if (!identity || seen.has(identity)) continue;
      seen.add(identity);
      rows.push({
        id: `${incident.id}:${identity}`,
        reportCode: entry.reportCode || identity,
        outlet: entry.outlet || entry.title || "—",
        date: incident.occurredAt,
        incidentCode: incident.incidentCode || incident.id,
        incidentTitle: incident.name,
        url: entry.url,
        incident,
      });
    }
  }
  return rows;
}

export function rowSearchText(row: Record<string, unknown>) {
  return Object.values(row)
    .filter((value) => value != null && typeof value !== "object")
    .join(" ")
    .toLowerCase();
}

export function filterDirectoryRows<T extends Record<string, unknown>>(rows: T[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => rowSearchText(row).includes(needle));
}

function compareValues(left: unknown, right: unknown) {
  if (left == null && right == null) return 0;
  if (left == null) return 1;
  if (right == null) return -1;
  if (typeof left === "number" && typeof right === "number") return left - right;
  return String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" });
}

export function sortDirectoryRows<T extends Record<string, unknown>>(
  rows: T[],
  column: string,
  direction: SortDirection,
) {
  const factor = direction === "desc" ? -1 : 1;
  return [...rows].sort((left, right) => {
    const result = compareValues(left[column], right[column]);
    if (result !== 0) return result * factor;
    return String(left.id ?? left.key ?? "").localeCompare(String(right.id ?? right.key ?? ""));
  });
}

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export function rowsToCsv(columns: { key: string; label: string }[], rows: Record<string, unknown>[]) {
  const header = columns.map((column) => csvCell(column.label)).join(",");
  const body = rows.map((row) => columns.map((column) => csvCell(row[column.key])).join(","));
  return [header, ...body].join("\n");
}

export function rowsToJson(rows: Record<string, unknown>[]) {
  return JSON.stringify(rows, null, 2);
}

export function downloadText(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
