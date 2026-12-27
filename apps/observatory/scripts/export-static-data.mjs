#!/usr/bin/env node
/**
 * Export static observatory JSON from existing repo SQL.
 * Prefers real published incidents in apps/web/data/real-incidents.sql.
 * Does not invent actors, CVEs, or taxonomy terms when those fields are empty.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(scriptDir, "../../..");
const outDir = join(scriptDir, "../public/data");
const realIncidentsPath = join(repoRoot, "apps/web/data/real-incidents.sql");
const snapshotPath = join(repoRoot, "apps/web/data/observatory-snapshot.sql");

const MARKET_GEO = {
  SG: { name: "Singapore", lat: 1.3521, lon: 103.8198 },
  MY: { name: "Malaysia", lat: 4.2105, lon: 101.9758 },
  TH: { name: "Thailand", lat: 15.87, lon: 100.9925 },
  ID: { name: "Indonesia", lat: -0.7893, lon: 113.9213 },
  PH: { name: "Philippines", lat: 12.8797, lon: 121.774 },
  VN: { name: "Vietnam", lat: 14.0583, lon: 108.2772 },
  TW: { name: "Taiwan", lat: 23.6978, lon: 120.9605 },
  HK: { name: "Hong Kong", lat: 22.3193, lon: 114.1694 },
  KR: { name: "South Korea", lat: 35.9078, lon: 127.7669 },
  JP: { name: "Japan", lat: 36.2048, lon: 138.2529 },
  AU: { name: "Australia", lat: -25.2744, lon: 133.7751 },
  NZ: { name: "New Zealand", lat: -40.9006, lon: 174.886 },
  KH: { name: "Cambodia", lat: 12.5657, lon: 104.991 },
};

const SOURCE_PUBLISHERS = {
  "c510514a-0b37-4350-a178-8d0467b76544": "RNZ",
  "3bb3744b-6e6c-4faa-91e2-30e7397ba051": "Malay Mail",
  "7bf61234-47f6-4d43-a53a-399793dc99c7": "TWCERT/CC",
};

function parseSqlValue(input, start) {
  let i = start;
  while (i < input.length && /\s/.test(input[i])) i += 1;
  if (input.startsWith("NULL", i)) return { value: null, next: i + 4 };
  if (input.startsWith("false", i)) return { value: false, next: i + 5 };
  if (input.startsWith("true", i)) return { value: true, next: i + 4 };
  if (input.startsWith("ARRAY[]", i)) {
    const rest = input.slice(i);
    const cast = rest.match(/^ARRAY\[\]::[a-zA-Z0-9_[\]]+/);
    return { value: [], next: i + (cast ? cast[0].length : "ARRAY[]".length) };
  }
  if (input.startsWith("ARRAY[", i)) {
    i += 6;
    const items = [];
    while (i < input.length && input[i] !== "]") {
      while (i < input.length && /[\s,]/.test(input[i])) i += 1;
      if (input[i] === "]") break;
      const parsed = parseSqlValue(input, i);
      items.push(parsed.value);
      i = parsed.next;
    }
    return { value: items, next: i + 1 };
  }
  if (input[i] === "'") {
    i += 1;
    let value = "";
    while (i < input.length) {
      if (input[i] === "'" && input[i + 1] === "'") {
        value += "'";
        i += 2;
        continue;
      }
      if (input[i] === "'") {
        i += 1;
        break;
      }
      value += input[i];
      i += 1;
    }
    return { value, next: i };
  }
  const num = input.slice(i).match(/^-?\d+(?:\.\d+)?/);
  if (num) return { value: Number(num[0]), next: i + num[0].length };
  throw new Error(`Unable to parse SQL value at ${i}: ${input.slice(i, i + 40)}`);
}

function parseInsertRows(sql, table) {
  const marker = `INSERT INTO ${table} (`;
  const start = sql.indexOf(marker);
  if (start === -1) return [];
  const valuesAt = sql.indexOf("VALUES", start);
  if (valuesAt === -1) return [];
  let i = valuesAt + 6;
  const rows = [];
  while (i < sql.length) {
    while (i < sql.length && /\s/.test(sql[i])) i += 1;
    if (sql[i] !== "(") break;
    i += 1;
    const row = [];
    while (i < sql.length) {
      while (i < sql.length && /\s/.test(sql[i])) i += 1;
      if (sql[i] === ")") {
        i += 1;
        break;
      }
      const parsed = parseSqlValue(sql, i);
      row.push(parsed.value);
      i = parsed.next;
      while (i < sql.length && /\s/.test(sql[i])) i += 1;
      if (sql[i] === ",") i += 1;
    }
    rows.push(row);
    while (i < sql.length && /[\s,]/.test(sql[i])) i += 1;
    if (sql[i] === ";") break;
  }
  return rows;
}

function publisherFromUrl(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.endsWith("rnz.co.nz")) return "RNZ";
    if (host.endsWith("malaymail.com")) return "Malay Mail";
    if (host.endsWith("twcert.org.tw")) return "TWCERT/CC";
    return host;
  } catch {
    return "";
  }
}

function confidenceFromStatus(status) {
  if (status === "confirmed") return "high";
  if (status === "reported") return "medium";
  return "";
}

function emptySeverityBreakdown() {
  return { critical: 0, high: 0, medium: 0, low: 0, unspecified: 0 };
}

function loadRealCorpus() {
  const sql = readFileSync(realIncidentsPath, "utf8");
  const organisations = parseInsertRows(sql, "organisations").map((row) => ({
    id: row[0],
    slug: row[1],
    name: row[2],
    headquartersMarket: row[3],
    sector: row[4],
    isDemo: row[5],
  }));
  const articles = parseInsertRows(sql, "articles").map((row) => ({
    id: row[0],
    sourceId: row[1],
    canonicalUrl: row[2],
    title: row[4],
    publishedAt: row[6],
  }));
  const incidents = parseInsertRows(sql, "incidents").map((row) => ({
    id: row[0],
    slug: row[1],
    status: row[4],
    disclosedOn: row[5],
    eventTypes: row[10] ?? [],
    severityRationale: row[11],
    summary: row[12],
    isDemo: row[13],
  }));
  const markets = parseInsertRows(sql, "incident_markets").map((row) => ({
    incidentId: row[0],
    market: row[1],
  }));
  const incidentOrgs = parseInsertRows(sql, "incident_organisations").map((row) => ({
    incidentId: row[0],
    organisationId: row[1],
  }));
  const incidentArticles = parseInsertRows(sql, "incident_articles").map((row) => ({
    incidentId: row[0],
    articleId: row[1],
  }));
  const assertions = parseInsertRows(sql, "assertions").map((row) => ({
    id: row[0],
    incidentId: row[1],
    predicate: row[2],
    value: row[3],
    mode: row[4],
  }));
  const evidence = parseInsertRows(sql, "evidence").map((row) => ({
    id: row[0],
    assertionId: row[1],
    articleId: row[2],
    locator: row[3],
    stance: row[4],
  }));
  return {
    source: "apps/web/data/real-incidents.sql",
    organisations,
    articles,
    incidents: incidents.filter((row) => row.isDemo === false),
    markets,
    incidentOrgs,
    incidentArticles,
    assertions,
    evidence,
  };
}

function buildExport(corpus) {
  const orgById = new Map(corpus.organisations.map((org) => [org.id, org]));
  const articleById = new Map(corpus.articles.map((article) => [article.id, article]));
  const assertionById = new Map(corpus.assertions.map((row) => [row.id, row]));

  const incidents = corpus.incidents.map((incident) => {
    const orgIds = corpus.incidentOrgs
      .filter((row) => row.incidentId === incident.id)
      .map((row) => row.organisationId);
    const orgs = orgIds.map((id) => orgById.get(id)).filter(Boolean);
    const marketCodes = corpus.markets
      .filter((row) => row.incidentId === incident.id)
      .map((row) => row.market);
    const articleIds = corpus.incidentArticles
      .filter((row) => row.incidentId === incident.id)
      .map((row) => row.articleId);
    const sources = articleIds
      .map((id) => articleById.get(id))
      .filter(Boolean)
      .map((article) => ({
        title: article.title,
        url: article.canonicalUrl,
        publisher: SOURCE_PUBLISHERS[article.sourceId] || publisherFromUrl(article.canonicalUrl),
      }));
    const citations = corpus.evidence
      .filter((row) => assertionById.get(row.assertionId)?.incidentId === incident.id)
      .map((row) => {
        const assertion = assertionById.get(row.assertionId);
        const article = articleById.get(row.articleId);
        return {
          locator: row.locator,
          stance: row.stance,
          predicate: assertion?.predicate ?? "",
          value: assertion?.value ?? "",
          title: article?.title ?? "",
          url: article?.canonicalUrl ?? "",
          publisher: article
            ? SOURCE_PUBLISHERS[article.sourceId] || publisherFromUrl(article.canonicalUrl)
            : "",
        };
      });
    return {
      id: incident.slug,
      name: orgs[0]?.name ?? incident.slug,
      markets: marketCodes,
      sectors: [...new Set(orgs.map((org) => org.sector).filter(Boolean))],
      eventTypes: incident.eventTypes,
      severity: "",
      confidence: confidenceFromStatus(incident.status),
      occurredAt: incident.disclosedOn,
      summary: incident.summary,
      sources,
      taxonomy: [],
      actors: [],
      cves: [],
      geo: marketCodes.map((market) => ({
        market,
        lat: MARKET_GEO[market]?.lat ?? null,
        lon: MARKET_GEO[market]?.lon ?? null,
      })),
      status: incident.status,
      severityRationale: incident.severityRationale,
      organisations: orgs.map((org) => ({ id: org.slug, name: org.name, sector: org.sector })),
      citations,
    };
  });

  const markets = Object.entries(MARKET_GEO).map(([code, meta]) => {
    const related = incidents.filter((incident) => incident.markets.includes(code));
    const severityBreakdown = emptySeverityBreakdown();
    for (const incident of related) {
      const key = incident.severity || "unspecified";
      if (key in severityBreakdown) severityBreakdown[key] += 1;
      else severityBreakdown.unspecified += 1;
    }
    return {
      code,
      name: meta.name,
      incidentCount: related.length,
      severityBreakdown,
      lat: meta.lat,
      lon: meta.lon,
    };
  });

  const nodes = [];
  const edges = [];
  const seen = new Set();
  const addNode = (node) => {
    if (seen.has(node.id)) return;
    seen.add(node.id);
    nodes.push(node);
  };

  for (const market of markets) {
    addNode({
      id: `market:${market.code}`,
      type: "market",
      label: market.name,
      meta: { code: market.code, incidentCount: market.incidentCount },
    });
  }

  for (const incident of incidents) {
    addNode({
      id: `incident:${incident.id}`,
      type: "incident",
      label: incident.name,
      meta: { occurredAt: incident.occurredAt, eventTypes: incident.eventTypes },
    });
    for (const org of incident.organisations) {
      addNode({
        id: `organisation:${org.id}`,
        type: "organisation",
        label: org.name,
        meta: { sector: org.sector },
      });
      edges.push({
        source: `incident:${incident.id}`,
        target: `organisation:${org.id}`,
        type: "affects",
        weight: 1,
      });
    }
    for (const market of incident.markets) {
      edges.push({
        source: `incident:${incident.id}`,
        target: `market:${market}`,
        type: "disclosed-in",
        weight: 1,
      });
    }
    for (const eventType of incident.eventTypes) {
      addNode({
        id: `event:${eventType}`,
        type: "eventType",
        label: eventType,
        meta: {},
      });
      edges.push({
        source: `incident:${incident.id}`,
        target: `event:${eventType}`,
        type: "classified-as",
        weight: 1,
      });
    }
    for (const source of incident.sources) {
      const sourceId = `source:${source.publisher || source.url}`;
      addNode({
        id: sourceId,
        type: "source",
        label: source.publisher || source.title,
        meta: { url: source.url },
      });
      edges.push({
        source: `incident:${incident.id}`,
        target: sourceId,
        type: "cited",
        weight: 1,
      });
    }
  }

  const bucketMap = new Map();
  for (const incident of incidents) {
    const date = incident.occurredAt;
    if (!bucketMap.has(date)) bucketMap.set(date, { date, count: 0, incidentIds: [] });
    const bucket = bucketMap.get(date);
    bucket.count += 1;
    bucket.incidentIds.push(incident.id);
  }
  const timeline = {
    granularity: "day",
    buckets: [...bucketMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };

  const generatedAt = new Date().toISOString();
  const meta = {
    generatedAt,
    basePath: "/cyber-observatory",
    marketCount: markets.length,
    incidentCount: incidents.length,
    schemaVersion: "1.0.0",
    source: corpus.source,
    notes: [
      "Severity is empty when the source records do not code a severity value.",
      "Actors, CVEs, and taxonomy stay empty when those fields are not present.",
      "geo coordinates are market centroids, not incident locations.",
      "confidence is derived from the published status field: confirmed=high, reported=medium.",
    ],
  };

  return { incidents, markets, graph: { nodes, edges }, timeline, meta };
}

function writeJson(name, data) {
  writeFileSync(join(outDir, name), `${JSON.stringify(data, null, 2)}\n`);
}

mkdirSync(outDir, { recursive: true });
readFileSync(snapshotPath, "utf8");
const exported = buildExport(loadRealCorpus());
writeJson("incidents.json", exported.incidents);
writeJson("markets.json", exported.markets);
writeJson("graph.json", exported.graph);
writeJson("timeline.json", exported.timeline);
writeJson("meta.json", exported.meta);
console.log(
  `Exported ${exported.meta.incidentCount} incidents and ${exported.meta.marketCount} markets to ${outDir}`,
);
