#!/usr/bin/env node
/**
 * Checks exported incident slugs, public codes, dates, URLs, reviewed merges, and affectedIndividuals.
 * affectedIndividuals must be omitted, null, or a positive integer.
 * This is not the full schema validator planned in NEXT.md.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { INCIDENT_CODE_RE, REPORT_CODE_RE } from "./public-codes.mjs";

const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const CONFIRMED_MERGES = [
  {
    retiredSlug: "umd-south-korean-construction-trade-organization-2024-01-15-j0pyfuok",
    survivorSlug: "umd-south-korean-construction-trade-organization-2024-01-05-eca507c1",
    urls: ["https://www.bleepingcomputer.com/news/security/north-korean-hackers-exploit-vpn-update-flaw-to-install-malware/"],
  },
  {
    retiredSlug: "umd-updoc-2026-08-07-p4N8sK2v",
    survivorSlug: "umd-updoc-2026-08-05-oxc09140",
    urls: [
      "https://databreaches.net/2026/08/05/au-updoc-patients-notified-of-security-breach-where-personal-information-may-have-been-stolen/",
      "https://thecyberexpress.com/updoc-data-breach",
    ],
  },
  {
    retiredSlug: "umd-go2-health-2026-08-01-conrbxge",
    survivorSlug: "umd-go2-health-2026-07-21-c5e18a7f",
    urls: [
      "https://www.abc.net.au/news/2026-07-21/go2-health-everton-park-medical-clinic-data-breach/106940168",
      "https://databreaches.net/2026/08/01/au-go2-health-medical-clinic-in-brisbane-waited-almost-three-months-to-alert-patients-it-was-hacked/",
    ],
  },
];

const KEEP_SEPARATE = [
  ["umd-mirae-asset-securities-2026-11-07-5a509ccb", "umd-mirae-asset-securities-2026-11-07-eda5533f"],
  ["umd-mitsui-sumitomo-insurance-2026-11-09-8090f279", "umd-mitsui-sumitomo-insurance-2026-11-09-e12ea431"],
  ["umd-korea-electric-power-corporation-kepco-2026-11-24-6b042df1", "umd-korea-electric-power-corporation-kepco-2026-11-24-d7841fc9"],
  [
    "umd-undisclosed-philippine-marine-engineering-and-sh-2026-08-26-5ziti46u",
    "umd-undisclosed-philippine-marine-engineering-and-sh-2026-08-26-qiwgesj8",
  ],
];

const defaultIncidentsPath = join(dirname(fileURLToPath(import.meta.url)), "../public/data/incidents.json");
const defaultMetaPath = join(dirname(fileURLToPath(import.meta.url)), "../public/data/meta.json");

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

export function isAffectedIndividuals(value) {
  return value == null || (typeof value === "number" && Number.isInteger(value) && value > 0);
}


function collectUrlErrors(urls, label, slug, errors, { unique = true } = {}) {
  const seen = new Set();
  for (const url of urls) {
    if (!isHttpUrl(url)) {
      errors.push(`${slug}: invalid ${label} URL ${JSON.stringify(url)}`);
      continue;
    }
    if (!unique) continue;
    if (seen.has(url)) errors.push(`${slug}: duplicate ${label} URL ${url}`);
    else seen.add(url);
  }
}

export function validateIncidents(incidents, meta = null) {
  const errors = [];
  if (!Array.isArray(incidents)) return ["incidents.json must be an array"];
  if (incidents.length === 0) return ["incidents.json must contain at least one incident"];

  const seenSlugs = new Set();
  const seenCodes = new Set();
  const bySlug = new Map();

  for (const [index, incident] of incidents.entries()) {
    const slug = incident?.id;
    const label = isIncidentSlug(slug) ? slug : `incident[${index}]`;
    bySlug.set(slug, incident);

    if (!isIncidentSlug(slug)) errors.push(`${label}: invalid slug ${JSON.stringify(slug)}`);
    else if (seenSlugs.has(slug)) errors.push(`${slug}: duplicate slug`);
    else seenSlugs.add(slug);

    if (!INCIDENT_CODE_RE.test(incident?.incidentCode || "")) {
      errors.push(`${label}: invalid incidentCode ${JSON.stringify(incident?.incidentCode)}`);
    } else if (seenCodes.has(incident.incidentCode)) {
      errors.push(`${incident.incidentCode}: duplicate incidentCode`);
    } else {
      seenCodes.add(incident.incidentCode);
    }

    if (!isIncidentDate(incident?.occurredAt)) {
      errors.push(`${label}: invalid date ${JSON.stringify(incident?.occurredAt)}`);
    }

    if (!isAffectedIndividuals(incident?.affectedIndividuals)) {
      errors.push(
        `${label}: affectedIndividuals must be null, omitted, or a positive integer, got ${JSON.stringify(incident?.affectedIndividuals)}`,
      );
    }


    const sources = Array.isArray(incident?.sources) ? incident.sources : [];
    if (sources.length === 0) errors.push(`${label}: missing source URLs`);
    else {
      collectUrlErrors(
        sources.map((source) => source?.url),
        "source",
        label,
        errors,
      );
      for (const source of sources) {
        if (!REPORT_CODE_RE.test(source?.reportCode || "")) {
          errors.push(`${label}: invalid reportCode ${JSON.stringify(source?.reportCode)}`);
        }
      }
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

  if (meta) {
    const redirects = Array.isArray(meta.redirects) ? meta.redirects : [];
    const redirectBySlug = new Map(redirects.map((row) => [row.retiredSlug, row]));
    for (const merge of CONFIRMED_MERGES) {
      if (bySlug.has(merge.retiredSlug)) {
        errors.push(`${merge.retiredSlug}: confirmed duplicate is still published`);
      }
      const survivor = bySlug.get(merge.survivorSlug);
      if (!survivor) {
        errors.push(`${merge.survivorSlug}: surviving incident is missing`);
        continue;
      }
      const urls = new Set((survivor.sources || []).map((source) => source.url));
      for (const url of merge.urls) {
        if (!urls.has(url)) errors.push(`${merge.survivorSlug}: missing merged citation ${url}`);
      }
      const redirect = redirectBySlug.get(merge.retiredSlug);
      if (!redirect) errors.push(`${merge.retiredSlug}: missing retired-code redirect`);
      else if (redirect.survivorSlug !== merge.survivorSlug) {
        errors.push(`${merge.retiredSlug}: redirect does not point at ${merge.survivorSlug}`);
      } else if (redirect.survivorCode !== survivor.incidentCode) {
        errors.push(`${merge.retiredSlug}: redirect survivorCode does not match ${survivor.incidentCode}`);
      }
    }

    for (const [left, right] of KEEP_SEPARATE) {
      if (!bySlug.has(left) || !bySlug.has(right)) {
        errors.push(`${left} and ${right}: same-day distinct incidents must both remain published`);
      }
    }
  }

  return errors;
}

export function validateIncidentsFile(path = defaultIncidentsPath, metaPath = defaultMetaPath) {
  const incidents = JSON.parse(readFileSync(path, "utf8"));
  const meta = JSON.parse(readFileSync(metaPath, "utf8"));
  return validateIncidents(incidents, meta);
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
