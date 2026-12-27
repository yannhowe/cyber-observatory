/**
 * Build the public crawl-source catalog from reviewed manifests.
 * Reads sources/candidates.json, sources/health-check.json, and the recorded
 * UMD CISSM dataset row. Does not invent publishers, markets, or URLs.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const CRAWL_SOURCE_STATUSES = ["active", "partial", "unavailable"];
export const CRAWL_SOURCE_CATEGORIES = ["CERT", "Regulator", "News", "Dataset", "Aggregator"];

export const UMD_CISSM_SOURCE = {
  id: "umd-cissm-cyber-events-database",
  name: "UMD CISSM Cyber Events Database",
  market: "Global",
  category: "Dataset",
  status: "active",
  url: "https://gotech.umd.edu/sites/default/files/2026-12/Cyber%20Events%20Database%20-%202014-November2026.xlsx",
};

const ROLE_CATEGORY = {
  cert: "CERT",
  regulator: "Regulator",
  news: "News",
  aggregator: "Aggregator",
  dataset: "Dataset",
};

const HEALTH_STATUS = {
  healthy: "active",
  partial: "partial",
  unavailable: "unavailable",
};

const STATUS_ORDER = { active: 0, partial: 1, unavailable: 2 };

export function isHttpUrl(value) {
  if (typeof value !== "string" || value.trim() === "") return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function slugifySourceId(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function categoryForRole(role) {
  return ROLE_CATEGORY[String(role || "").trim().toLowerCase()] || "";
}

export function statusForHealth(health) {
  return HEALTH_STATUS[String(health || "").trim().toLowerCase()] || "partial";
}

export function verifiedSourceUrl(candidate, health) {
  const homepageOk = health?.homepage_status === 200;
  const ordered = [
    homepageOk ? health?.homepage_url : "",
    homepageOk ? candidate?.homepage_url : "",
    health?.available ? health?.final_url : "",
    health?.endpoint,
    candidate?.homepage_url,
    candidate?.endpoint,
  ];
  for (const value of ordered) {
    if (isHttpUrl(value)) return value;
  }
  return "";
}

function healthKey(row) {
  return `${row?.publisher || ""}\n${row?.endpoint || ""}`;
}

export function buildCrawlSources(candidatesDoc, healthDoc, staticSources = [UMD_CISSM_SOURCE]) {
  const candidates = Array.isArray(candidatesDoc?.candidates) ? candidatesDoc.candidates : [];
  const healthRows = Array.isArray(healthDoc?.results) ? healthDoc.results : [];
  const healthByKey = new Map(healthRows.map((row) => [healthKey(row), row]));
  const usedIds = new Set();
  const sources = [];

  for (const candidate of candidates) {
    const name = String(candidate?.publisher || "").trim();
    const market = String(candidate?.market || "").trim();
    const category = categoryForRole(candidate?.role);
    const health = healthByKey.get(healthKey(candidate)) || null;
    const url = verifiedSourceUrl(candidate, health);
    if (!name || !market || !category || !url) {
      throw new Error(`Unable to export crawl source ${JSON.stringify(candidate?.publisher || candidate)}`);
    }
    let id = slugifySourceId(name);
    if (!id) throw new Error(`Unable to slug crawl source ${JSON.stringify(name)}`);
    if (usedIds.has(id)) id = `${id}-${slugifySourceId(market)}`;
    if (usedIds.has(id)) throw new Error(`Duplicate crawl source id ${id}`);
    usedIds.add(id);
    sources.push({
      id,
      name,
      market,
      category,
      status: statusForHealth(health?.health),
      url,
    });
  }

  for (const extra of staticSources) {
    if (!extra?.id || usedIds.has(extra.id)) continue;
    if (!extra.name || !extra.market || !extra.category || !isHttpUrl(extra.url)) {
      throw new Error(`Invalid static crawl source ${JSON.stringify(extra?.id || extra)}`);
    }
    usedIds.add(extra.id);
    sources.push({
      id: extra.id,
      name: extra.name,
      market: extra.market,
      category: extra.category,
      status: extra.status,
      url: extra.url,
    });
  }

  return sources.sort((left, right) => {
    const status = (STATUS_ORDER[left.status] ?? 9) - (STATUS_ORDER[right.status] ?? 9);
    if (status) return status;
    const market = left.market.localeCompare(right.market);
    if (market) return market;
    return left.name.localeCompare(right.name);
  });
}

export function loadCrawlSources(repoRoot) {
  const candidates = JSON.parse(readFileSync(join(repoRoot, "sources/candidates.json"), "utf8"));
  const health = JSON.parse(readFileSync(join(repoRoot, "sources/health-check.json"), "utf8"));
  return buildCrawlSources(candidates, health);
}
