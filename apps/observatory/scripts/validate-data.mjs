#!/usr/bin/env node
/**
 * Checks exported incident slugs, public codes, dates, URLs, reviewed merges, affectedIndividuals,
 * crawl-source catalog fields, and canonical event-type, sector, actor, market, and control-category vocabulary.
 * affectedIndividuals must be omitted, null, or a positive integer.
 * This is not the full schema validator planned in NEXT.md.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { INCIDENT_CODE_RE, REPORT_CODE_RE } from "./public-codes.mjs";
import {
  foldActor,
  foldLabel,
  isKebabOrLowerSlug,
  normalizeActors,
  normalizeEventTypes,
  normalizeSectors,
} from "./taxonomy-normalize.mjs";

const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const JPAC_MARKETS = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../lib/jpac-markets.json"), "utf8"),
);
const JPAC_MARKET_SET = new Set(JPAC_MARKETS);
const defaultMarketsPath = join(dirname(fileURLToPath(import.meta.url)), "../public/data/markets.json");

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
const defaultSourcesPath = join(dirname(fileURLToPath(import.meta.url)), "../public/data/sources.json");

const CRAWL_SOURCE_STATUSES = new Set(["active", "partial", "unavailable"]);
const CRAWL_SOURCE_CATEGORIES = new Set(["CERT", "Regulator", "News", "Dataset", "Aggregator"]);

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


function collectTagListErrors(values, field, label, errors, { kebab = false, normalize = null } = {}) {
  if (!Array.isArray(values)) return;
  const seen = new Set();
  for (const value of values) {
    if (typeof value !== "string") {
      errors.push(`${label}: ${field} value must be a string, got ${JSON.stringify(value)}`);
      continue;
    }
    if (value !== value.trim()) {
      errors.push(`${label}: ${field} has leading or trailing whitespace ${JSON.stringify(value)}`);
    }
    if (value.includes(";")) {
      errors.push(`${label}: ${field} has unsplit semicolon tag ${JSON.stringify(value)}`);
    }
    if (kebab && isKebabOrLowerSlug(value.trim())) {
      errors.push(`${label}: ${field} uses kebab-case or lowercase slug ${JSON.stringify(value)}`);
    }
    if (seen.has(value)) errors.push(`${label}: duplicate ${field} tag ${JSON.stringify(value)}`);
    else seen.add(value);
  }
  if (normalize) {
    const canonical = normalize(values);
    if (JSON.stringify(canonical) !== JSON.stringify(values)) {
      errors.push(
        `${label}: ${field} is not canonical, got ${JSON.stringify(values)} expected ${JSON.stringify(canonical)}`,
      );
    }
  }
}

function collectDatasetVocabErrors(incidents, field, getter, errors, { actorFold = false } = {}) {
  const byFold = new Map();
  for (const incident of incidents) {
    const values = getter(incident);
    if (!Array.isArray(values)) continue;
    for (const value of values) {
      if (typeof value !== "string" || !value.trim()) continue;
      const key = actorFold ? foldActor(value) : foldLabel(value);
      if (!key) continue;
      if (!byFold.has(key)) byFold.set(key, new Set());
      byFold.get(key).add(value);
    }
  }
  for (const variants of byFold.values()) {
    if (variants.size > 1) {
      errors.push(`${field}: case-insensitive or punctuation duplicate ${JSON.stringify([...variants].sort())}`);
    }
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

    collectTagListErrors(incident?.eventTypes, "eventTypes", label, errors, {
      kebab: true,
      normalize: normalizeEventTypes,
    });
    collectTagListErrors(incident?.sectors, "sectors", label, errors, {
      kebab: true,
      normalize: normalizeSectors,
    });
    collectTagListErrors(incident?.actors, "actors", label, errors, {
      normalize: normalizeActors,
    });
    collectTagListErrors(incident?.markets, "markets", label, errors);
    if (Array.isArray(incident?.markets)) {
      if (incident.markets.length === 0) {
        errors.push(`${label}: JPAC export requires at least one market`);
      }
      for (const market of incident.markets) {
        if (typeof market === "string" && market && !JPAC_MARKET_SET.has(market)) {
          errors.push(`${label}: non-JPAC market ${JSON.stringify(market)}`);
        }
      }
    }
    collectTagListErrors(incident?.controlCategories, "controlCategories", label, errors);
    if (Array.isArray(incident?.organisations)) {
      const orgSectors = [
        ...new Set(incident.organisations.map((org) => org?.sector).filter(Boolean)),
      ];
      collectTagListErrors(orgSectors, "organisation sector", label, errors, {
        kebab: true,
        normalize: (values) => normalizeSectors(values),
      });
    }
  }

  collectDatasetVocabErrors(incidents, "eventTypes", (incident) => incident?.eventTypes, errors);
  collectDatasetVocabErrors(incidents, "sectors", (incident) => incident?.sectors, errors);
  collectDatasetVocabErrors(incidents, "actors", (incident) => incident?.actors, errors, { actorFold: true });
  collectDatasetVocabErrors(incidents, "markets", (incident) => incident?.markets, errors);
  collectDatasetVocabErrors(incidents, "controlCategories", (incident) => incident?.controlCategories, errors);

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

export function validateMarkets(markets) {
  const errors = [];
  if (!Array.isArray(markets)) return ["markets.json must be an array"];
  const seen = new Set();
  for (const market of markets) {
    const code = market?.code;
    if (typeof code !== "string" || !code) {
      errors.push(`markets.json: invalid market code ${JSON.stringify(code)}`);
      continue;
    }
    if (!JPAC_MARKET_SET.has(code)) errors.push(`markets.json: non-JPAC market ${JSON.stringify(code)}`);
    if (seen.has(code)) errors.push(`markets.json: duplicate market ${code}`);
    else seen.add(code);
  }
  for (const code of JPAC_MARKETS) {
    if (!seen.has(code)) errors.push(`markets.json: missing JPAC market ${code}`);
  }
  return errors;
}

export function validateSources(sources, meta = null) {
  const errors = [];
  if (!Array.isArray(sources)) return ["sources.json must be an array"];
  if (sources.length === 0) return ["sources.json must contain at least one crawl source"];

  const seenIds = new Set();
  const seenNames = new Set();
  for (const [index, source] of sources.entries()) {
    const label = source?.id || `source[${index}]`;
    if (typeof source?.id !== "string" || !source.id.trim()) {
      errors.push(`${label}: missing source id`);
    } else if (seenIds.has(source.id)) {
      errors.push(`${source.id}: duplicate source id`);
    } else {
      seenIds.add(source.id);
    }
    if (typeof source?.name !== "string" || !source.name.trim()) {
      errors.push(`${label}: missing source name`);
    } else if (seenNames.has(source.name)) {
      errors.push(`${label}: duplicate source name ${JSON.stringify(source.name)}`);
    } else {
      seenNames.add(source.name);
    }
    if (typeof source?.market !== "string" || !source.market.trim()) {
      errors.push(`${label}: missing market`);
    }
    if (!CRAWL_SOURCE_CATEGORIES.has(source?.category)) {
      errors.push(`${label}: invalid category ${JSON.stringify(source?.category)}`);
    }
    if (!CRAWL_SOURCE_STATUSES.has(source?.status)) {
      errors.push(`${label}: invalid status ${JSON.stringify(source?.status)}`);
    }
    if (!isHttpUrl(source?.url)) {
      errors.push(`${label}: invalid source URL ${JSON.stringify(source?.url)}`);
    }
  }

  if (!sources.some((source) => source?.id === "umd-cissm-cyber-events-database" && source?.category === "Dataset")) {
    errors.push("sources.json must include the UMD CISSM Cyber Events Database dataset");
  }
  if (!sources.some((source) => source?.name === "RansomLook")) {
    errors.push("sources.json must include RansomLook");
  }
  if (meta && typeof meta.sourceCount === "number" && meta.sourceCount !== sources.length) {
    errors.push(`meta.sourceCount ${meta.sourceCount} does not match sources.json length ${sources.length}`);
  }
  return errors;
}

export function validateIncidentsFile(
  path = defaultIncidentsPath,
  metaPath = defaultMetaPath,
  marketsPath = defaultMarketsPath,
  sourcesPath = defaultSourcesPath,
) {
  const incidents = JSON.parse(readFileSync(path, "utf8"));
  const meta = JSON.parse(readFileSync(metaPath, "utf8"));
  const markets = JSON.parse(readFileSync(marketsPath, "utf8"));
  const sources = JSON.parse(readFileSync(sourcesPath, "utf8"));
  return [...validateIncidents(incidents, meta), ...validateMarkets(markets), ...validateSources(sources, meta)];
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
  console.log(`validate-data ok: ${defaultMarketsPath}`);
  console.log(`validate-data ok: ${defaultSourcesPath}`);
}
