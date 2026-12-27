"use client";

import { useMemo, useState } from "react";
import { DEFAULT_DIRECTORY_SORT } from "@/lib/session";
import { ArrowDown, ArrowUp, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { SearchField } from "@/components/motion/SearchField";
import { SlidingPills } from "@/components/motion/SlidingPills";
import {
  DIRECTORY_TABS,
  buildAdversaryRows,
  buildCompanyRows,
  buildIncidentRows,
  buildReportRows,
  downloadText,
  filterDirectoryRows,
  rowsToCsv,
  rowsToJson,
  sortDirectoryRows,
  type DirectoryTab,
  type SortDirection,
} from "@/lib/directory";
import { formatDate } from "@/lib/format";
import { formatCount } from "@/lib/metrics";
import type { CrawlSource, Incident } from "@/lib/types";
import { DirectorySourcesPanel } from "./DirectorySourcesPanel";

type Column = { key: string; label: string; numeric?: boolean };

const INCIDENT_COLUMNS: Column[] = [
  { key: "incidentCode", label: "Code" },
  { key: "date", label: "Date" },
  { key: "victimOrg", label: "Victim organisation" },
  { key: "markets", label: "Market" },
  { key: "industry", label: "Industry" },
  { key: "eventType", label: "Event type" },
  { key: "controlCategories", label: "Control category" },
  { key: "affectedIndividuals", label: "Affected individuals", numeric: true },
];

const COMPANY_COLUMNS: Column[] = [
  { key: "name", label: "Company" },
  { key: "incidentCount", label: "Incidents", numeric: true },
  { key: "markets", label: "Markets" },
  { key: "industries", label: "Industries" },
  { key: "latestDate", label: "Latest incident" },
  { key: "affectedIndividuals", label: "Affected individuals", numeric: true },
];

const ADVERSARY_COLUMNS: Column[] = [
  { key: "name", label: "Adversary" },
  { key: "incidentCount", label: "Incidents", numeric: true },
  { key: "markets", label: "Markets" },
  { key: "industries", label: "Industries" },
  { key: "latestDate", label: "Latest incident" },
];

const REPORT_COLUMNS: Column[] = [
  { key: "reportCode", label: "Report" },
  { key: "outlet", label: "Outlet" },
  { key: "date", label: "Date" },
  { key: "incidentCode", label: "Incident" },
  { key: "incidentTitle", label: "Title" },
  { key: "url", label: "URL" },
];

const DEFAULT_SORT = DEFAULT_DIRECTORY_SORT;

function affectedLabel(value: number | null) {
  return value == null ? "—" : formatCount(value);
}

function displayValue(column: Column, value: unknown) {
  if (column.key === "affectedIndividuals") return affectedLabel(typeof value === "number" ? value : null);
  if (column.key === "date" || column.key === "latestDate") return formatDate(String(value || ""));
  if (value == null || value === "") return "—";
  return String(value);
}

export function DirectoryView({
  incidents,
  sources = [],
  selectedIncidentId,
  onSelectIncident,
  onSelectCompany,
  onSelectAdversary,
  tab: tabProp,
  query: queryProp,
  sort: sortProp,
  onTabChange,
  onQueryChange,
  onSortChange,
}: {
  incidents: Incident[];
  sources?: CrawlSource[];
  selectedIncidentId?: string;
  onSelectIncident: (incident: Incident) => void;
  onSelectCompany: (key: string, name: string) => void;
  onSelectAdversary: (key: string, name: string) => void;
  tab?: DirectoryTab;
  query?: string;
  sort?: { column: string; direction: SortDirection };
  onTabChange?: (tab: DirectoryTab) => void;
  onQueryChange?: (query: string) => void;
  onSortChange?: (sort: { column: string; direction: SortDirection }) => void;
}) {
  const [tabState, setTabState] = useState<DirectoryTab>("incidents");
  const [queryState, setQueryState] = useState("");
  const [sortState, setSortState] = useState(DEFAULT_SORT.incidents);
  const tab = tabProp ?? tabState;
  const query = queryProp ?? queryState;
  const sort = sortProp ?? sortState;
  const setQuery = onQueryChange ?? setQueryState;

  const columns =
    tab === "incidents"
      ? INCIDENT_COLUMNS
      : tab === "companies"
        ? COMPANY_COLUMNS
        : tab === "adversaries"
          ? ADVERSARY_COLUMNS
          : REPORT_COLUMNS;

  const rows = useMemo(() => {
    const built =
      tab === "incidents"
        ? buildIncidentRows(incidents)
        : tab === "companies"
          ? buildCompanyRows(incidents)
          : tab === "adversaries"
            ? buildAdversaryRows(incidents)
            : buildReportRows(incidents);
    const searched = filterDirectoryRows(built as Record<string, unknown>[], query);
    return sortDirectoryRows(searched, sort.column, sort.direction);
  }, [incidents, query, sort.column, sort.direction, tab]);

  function changeTab(next: DirectoryTab) {
    if (onTabChange) onTabChange(next);
    else {
      setTabState(next);
      setSortState(DEFAULT_SORT[next]);
    }
  }

  function toggleSort(column: string) {
    const next =
      sort.column === column
        ? { column, direction: (sort.direction === "asc" ? "desc" : "asc") as SortDirection }
        : {
            column,
            direction: (column === "date" || column === "latestDate" || column === "incidentCount" ? "desc" : "asc") as SortDirection,
          };
    if (onSortChange) onSortChange(next);
    else setSortState(next);
  }

  function exportRows(kind: "csv" | "json") {
    const exportable = rows.map((row) => {
      const copy = { ...row };
      delete copy.incident;
      delete copy.incidentIds;
      return copy;
    });
    const stamp = tab === "reports" ? "source-reports" : tab;
    if (kind === "csv") {
      downloadText(`directory-${stamp}.csv`, rowsToCsv(columns, exportable), "text/csv;charset=utf-8");
      return;
    }
    downloadText(`directory-${stamp}.json`, rowsToJson(exportable), "application/json");
  }

  function activateRow(row: Record<string, unknown>) {
    if (tab === "incidents" || tab === "reports") {
      const incident = row.incident as Incident | undefined;
      if (incident) onSelectIncident(incident);
      return;
    }
    if (tab === "companies") {
      onSelectCompany(String(row.key), String(row.name));
      return;
    }
    onSelectAdversary(String(row.key), String(row.name));
  }

  const emptyLabel =
    tab === "adversaries"
      ? "No named adversaries match the current filters."
      : tab === "companies"
        ? "No victim organisations match the current filters."
        : tab === "reports"
          ? "No source reports match the current filters."
          : "No incidents match the current filters.";

  return (
    <section className="panel directory-view">
      <div className="panel-head">
        <h2 className="reveal-heading">Directory</h2>
        <Badge variant="secondary" className="telemetry">
          <RollingNumber value={rows.length} compact /> records
        </Badge>
      </div>

      <div className="directory-toolbar">
        <Tabs className="directory-tabs" value={tab} onValueChange={(next) => changeTab(next as DirectoryTab)}>
          <SlidingPills activeKey={tab} className="directory-tabs-pills">
            <TabsList variant="line" aria-label="Directory tables">
              {DIRECTORY_TABS.map((item) => (
                <TabsTrigger key={item.id} value={item.id}>
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </SlidingPills>
        </Tabs>
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search this table"
          ariaLabel="Search directory table"
          invalid={Boolean(query.trim()) && rows.length === 0}
        />
        <div className="directory-exports">
          <Button type="button" variant="outline" size="sm" onClick={() => exportRows("csv")}>
            <Download data-icon="inline-start" />
            Export CSV
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => exportRows("json")}>
            <Download data-icon="inline-start" />
            Export JSON
          </Button>
        </div>
      </div>

      <DirectorySourcesPanel sources={sources} />

      {rows.length === 0 ? (
        <p className="muted empty-shake" style={{ padding: "0.9rem 1.1rem" }}>
          {emptyLabel}
        </p>
      ) : (
        <>
          <div className="directory-table-wrap">
            <table className="incident-table directory-table">
              <thead>
                <tr>
                  {columns.map((column) => {
                    const active = sort.column === column.key;
                    return (
                      <th key={column.key} aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}>
                        <button type="button" className="directory-sort" onClick={() => toggleSort(column.key)}>
                          {column.label}
                          {active ? (
                            sort.direction === "asc" ? (
                              <ArrowUp size={12} aria-hidden="true" />
                            ) : (
                              <ArrowDown size={12} aria-hidden="true" />
                            )
                          ) : null}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const selected =
                    tab === "incidents" || tab === "reports"
                      ? selectedIncidentId && (row.incident as Incident | undefined)?.id === selectedIncidentId
                      : false;
                  return (
                    <tr
                      key={String(row.id ?? row.key)}
                      tabIndex={0}
                      aria-selected={selected || undefined}
                      onClick={() => activateRow(row)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          activateRow(row);
                        }
                      }}
                    >
                      {columns.map((column) => (
                        <td key={column.key} className={column.key === "incidentCode" || column.key === "reportCode" ? "telemetry" : undefined}>
                          {column.key === "url" && row.url ? (
                            <a
                              className="evidence-link directory-url"
                              href={String(row.url)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(event) => event.stopPropagation()}
                            >
                              {String(row.url)}
                            </a>
                          ) : (
                            displayValue(column, row[column.key])
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="directory-cards">
            {rows.map((row) => (
              <li key={`card-${String(row.id ?? row.key)}`}>
                <button type="button" className="directory-card" onClick={() => activateRow(row)}>
                  {columns.map((column) => (
                    <span key={column.key} className="directory-card-field">
                      <em>{column.label}</em>
                      {column.key === "url" && row.url ? (
                        <a
                          className="evidence-link directory-url"
                          href={String(row.url)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {String(row.url)}
                        </a>
                      ) : (
                        <strong>{displayValue(column, row[column.key])}</strong>
                      )}
                    </span>
                  ))}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
