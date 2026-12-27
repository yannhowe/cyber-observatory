#!/usr/bin/env node
/**
 * Lightweight checks for exported incident slugs, dates, URLs, and duplicates.
 * This is not the full schema validator planned in NEXT.md.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const defaultIncidentsPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../public/data/incidents.json",
);

export function isIncidentSlug(value) {
  return typeof value === "string" && SLUG_RE.test(value);
}

export function isIncidentDate(value) {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isHttpUrl(value) {
  if (typeof value !== "string" || value.trim() === "") return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function collectUrlErrors(urls, label, slug, errors, { unique = true } = {}) {
  const seen = new Set();
  for (const url of urls) {
    if (!isHttpUrl(url)) {
      errors.push(`${slug}: invalid ${label} URL ${JSON.stringify(url)}`);
      continue;
    }
    if (!unique) continue;
    if (seen.has(url)) {
      errors.push(`${slug}: duplicate ${label} URL ${url}`);
    } else {
      seen.add(url);
    }
  }
}

export function validateIncidents(incidents) {
  const errors = [];
  if (!Array.isArray(incidents)) {
    return ["incidents.json must be an array"];
  }
  if (incidents.length === 0) {
    return ["incidents.json must contain at least one incident"];
  }

  const seenSlugs = new Set();
  for (const [index, incident] of incidents.entries()) {
    const slug = incident?.id;
    const label = isIncidentSlug(slug) ? slug : `incident[${index}]`;

    if (!isIncidentSlug(slug)) {
      errors.push(`${label}: invalid slug ${JSON.stringify(slug)}`);
    } else if (seenSlugs.has(slug)) {
      errors.push(`${slug}: duplicate slug`);
    } else {
      seenSlugs.add(slug);
    }

    if (!isIncidentDate(incident?.occurredAt)) {
      errors.push(`${label}: invalid date ${JSON.stringify(incident?.occurredAt)}`);
    }

    const sources = Array.isArray(incident?.sources) ? incident.sources : [];
    if (sources.length === 0) {
      errors.push(`${label}: missing source URLs`);
    } else {
      collectUrlErrors(
        sources.map((source) => source?.url),
        "source",
        label,
        errors,
      );
    }

    const citations = Array.isArray(incident?.citations) ? incident.citations : [];
    if (citations.length > 0) {
      collectUrlErrors(
        citations.map((citation) => citation?.url),
        "citation",
        label,
        errors,
        { unique: false },
      );
    }
  }

  return errors;
}

export function validateIncidentsFile(path = defaultIncidentsPath) {
  const incidents = JSON.parse(readFileSync(path, "utf8"));
  return validateIncidents(incidents);
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

if (isDirectRun()) {
  const path = process.argv[2] || defaultIncidentsPath;
  const errors = validateIncidentsFile(path);
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    console.error(`validate-data failed with ${errors.length} error(s)`);
    process.exit(1);
  }
  console.log(`validate-data ok: ${path}`);
}
