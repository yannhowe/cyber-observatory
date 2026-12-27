#!/usr/bin/env node
/**
 * Export static observatory JSON from existing repo SQL.
 * Reads only real published incidents in apps/web/data/real-incidents.sql.
 * Rejects demo or fictional rows. Does not invent actors, CVEs, taxonomy terms, or severity.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { assignIncidentCodes, assignReportCodes } from "./public-codes.mjs";
import { classifyControlCategories, controlCategoryLabel } from "./control-categories.mjs";
import { loadCrawlSources } from "./crawl-sources.mjs";
import {
  normalizeActors,
  normalizeEventTypes,
  normalizeMarkets,
  normalizeSector,
  normalizeSectors,
} from "./taxonomy-normalize.mjs";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(scriptDir, "../../..");
const outDir = join(scriptDir, "../public/data");
const realIncidentsPath = join(repoRoot, "apps/web/data/real-incidents.sql");
const snapshotPath = join(repoRoot, "apps/web/data/observatory-snapshot.sql");
const JPAC_MARKETS = JSON.parse(readFileSync(join(scriptDir, "../lib/jpac-markets.json"), "utf8"));
const JPAC_MARKET_SET = new Set(JPAC_MARKETS);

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

const SMALL_TERRITORY_GEO = {
  AD: { name: "Andorra", lat: 42.5462, lon: 1.6016 },
  BB: { name: "Barbados", lat: 13.1939, lon: -59.5432 },
  BH: { name: "Bahrain", lat: 26.0667, lon: 50.5577 },
  CW: { name: "Curaçao", lat: 12.1696, lon: -68.99 },
  GG: { name: "Guernsey", lat: 49.4657, lon: -2.5853 },
  KY: { name: "Cayman Islands", lat: 19.3133, lon: -81.2546 },
  LI: { name: "Liechtenstein", lat: 47.166, lon: 9.5554 },
  MO: { name: "Macau", lat: 22.1987, lon: 113.5439 },
  MT: { name: "Malta", lat: 35.9375, lon: 14.3754 },
  MV: { name: "Maldives", lat: 3.2028, lon: 73.2207 },
  PW: { name: "Palau", lat: 7.515, lon: 134.5825 },
  SC: { name: "Seychelles", lat: -4.6796, lon: 55.492 },
  TO: { name: "Tonga", lat: -21.1789, lon: -175.1982 },
};

const SOURCE_PUBLISHERS = {
  "c510514a-0b37-4350-a178-8d0467b76544": "RNZ",
  "3bb3744b-6e6c-4faa-91e2-30e7397ba051": "Malay Mail",
  "7bf61234-47f6-4d43-a53a-399793dc99c7": "TWCERT/CC",
};

const SEVERITY_CODES = new Set(["critical", "high", "medium", "low"]);
const CVE_RE = /^CVE-\d{4}-\d{4,}$/i;
const TECHNIQUE_RE = /^(T\d{4}(?:\.\d{3})?)\s+(.+)$/;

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
  const rows = [];
  let from = 0;
  while (from < sql.length) {
    const start = sql.indexOf(marker, from);
    if (start === -1) break;
    const valuesAt = sql.indexOf("VALUES", start);
    if (valuesAt === -1) break;
    let i = valuesAt + 6;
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
      if (sql[i] === ";") {
        i += 1;
        break;
      }
    }
    from = i;
  }
  return rows;
}

function ringCentroid(ring) {
  let area = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    x += (x0 + x1) * cross;
    y += (y0 + y1) * cross;
  }
  if (!area) return null;
  area *= 0.5;
  return { lon: x / (6 * area), lat: y / (6 * area), area };
}

function geometryCentroid(geometry) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  let lon = 0;
  let lat = 0;
  let area = 0;
  for (const polygon of polygons) {
    const outer = polygon[0];
    if (!outer) continue;
    const piece = ringCentroid(outer);
    if (!piece) continue;
    lon += piece.lon * piece.area;
    lat += piece.lat * piece.area;
    area += piece.area;
  }
  if (!area) return null;
  return { lon: lon / area, lat: lat / area };
}

function loadCountryGeo() {
  const geo = { ...SMALL_TERRITORY_GEO, ...MARKET_GEO };
  const worldPath = join(scriptDir, "../components/spatial/geo/world-110m.json");
  const world = JSON.parse(readFileSync(worldPath, "utf8"));
  for (const feature of world.features ?? []) {
    const code = String(feature.properties?.iso_a2 ?? "");
    if (code.length !== 2 || geo[code]) continue;
    const centroid = geometryCentroid(feature.geometry);
    if (!centroid) continue;
    geo[code] = {
      name: String(feature.properties?.name ?? code),
      lat: centroid.lat,
      lon: centroid.lon,
    };
  }
  return geo;
}

function publisherFromUrl(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.endsWith("rnz.co.nz")) return "RNZ";
    if (host.endsWith("malaymail.com")) return "Malay Mail";
    if (host.endsWith("twcert.org.tw")) return "TWCERT/CC";
    if (host.endsWith("pdpc.gov.sg")) return "PDPC Singapore";
    if (host.endsWith("csa.gov.sg")) return "CSA Singapore";
    if (host.endsWith("caas.gov.sg")) return "CAAS";
    if (host.endsWith("privacy.org.nz")) return "NZ Privacy Commissioner";
    if (host.endsWith("pipc.go.kr")) return "PIPC";
    if (host.endsWith("hkcert.org")) return "HKCERT";
    if (host.endsWith("acnc.gov.au")) return "ACNC";
    if (host.endsWith("digital.go.jp")) return "Digital Agency Japan";
    if (host.endsWith("mddi.gov.sg")) return "MDDI Singapore";
    if (host.endsWith("opengovsg.substack.com")) return "Open Government Products";
    if (host.endsWith("bunnings.co.nz") || host.endsWith("bunnings.com.au")) return "Bunnings";
    if (host.endsWith("imda.gov.sg")) return "IMDA";
    if (host.endsWith("privacy.gov.ph")) return "NPC Philippines";
    if (host.endsWith("vnexpress.net")) return "VnExpress";
    if (host.endsWith("phnompenhpost.com")) return "Phnom Penh Post";
    if (host.endsWith("kfc.co.jp")) return "KFC Japan";
    if (host.endsWith("yna.co.kr")) return "Yonhap";
    if (host.endsWith("heraldcorp.com")) return "Herald Business";
    if (host.endsWith("ransomlook.io")) return "RansomLook";
    return host;
  } catch {
    return "";
  }
}

function publisherFor(article) {
  if (!article) return "";
  return SOURCE_PUBLISHERS[article.sourceId] || publisherFromUrl(article.canonicalUrl);
}

function confidenceFromStatus(status) {
  if (status === "confirmed") return "high";
  if (status === "reported") return "medium";
  if (status === "claimed") return "low";
  return "";
}

function emptySeverityBreakdown() {
  return { critical: 0, high: 0, medium: 0, low: 0, unspecified: 0 };
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function parseAffectedIndividuals(incidentAssertions) {
  const assertion = incidentAssertions.find((row) => row.predicate === "affected_individuals");
  if (!assertion) return null;
  const raw = String(assertion.value ?? "").trim();
  if (!/^[1-9]\d*$/.test(raw)) {
    throw new Error(`affected_individuals must be a positive integer, got ${JSON.stringify(assertion.value)}`);
  }
  return Number(raw);
}

function parseTechnique(value, mode) {
  const match = String(value || "").trim().match(TECHNIQUE_RE);
  if (!match) return null;
  return {
    type: "mitre-attack",
    id: match[1],
    label: match[2].trim(),
    mode: mode || "observed",
  };
}

function emptyTechnicalDetails() {
  return {
    initialAccess: "",
    attackVector: "",
    malwareFamily: "",
    ransomwareGroup: "",
    exploitedCves: [],
    cveEnrichment: [],
    mitreTechniques: [],
    affectedSystems: [],
    impactNotes: "",
    postMortems: [],
  };
}

function parseSnapshotCatalog(sql) {
  const catalog = new Map();
  const vulnRe =
    /INSERT INTO public\.vulnerabilities VALUES \('([^']+)', (?:NULL|'[^']*'), (?:NULL|'([^']*)'), (?:NULL|'([^']*)'), (?:NULL|'[^']*'), (?:NULL|'[^']*'), (?:NULL|'([^']*)'), (NULL|[0-9.]+), (NULL|'[^']*'), (true|false)\);/g;
  for (const match of sql.matchAll(vulnRe)) {
    if (match[7] === "true") continue;
    catalog.set(match[1], {
      id: match[1],
      vendor: match[2] || "",
      product: match[3] || "",
      cvssVector: match[4] || "",
      cvssScore: match[5] === "NULL" ? null : Number(match[5]),
      kevDate: match[6] === "NULL" ? "" : match[6].slice(1, -1),
      epssScore: null,
      epssAsOf: "",
    });
  }
  const epssRe =
    /INSERT INTO public\.score_history VALUES \('[^']+', '([^']+)', 'epss', '([^']+)', ([0-9.]+), (?:NULL|'[^']*')\);/g;
  for (const match of sql.matchAll(epssRe)) {
    const row = catalog.get(match[1]);
    if (!row) continue;
    if (!row.epssAsOf || match[2] >= row.epssAsOf) {
      row.epssScore = Number(match[3]);
      row.epssAsOf = match[2];
    }
  }
  return catalog;
}

function enrichCves(cves, catalog) {
  return cves.map((id) => {
    const row = catalog.get(id);
    return (
      row || {
        id,
        vendor: "",
        product: "",
        cvssScore: null,
        cvssVector: "",
        kevDate: "",
        epssScore: null,
        epssAsOf: "",
      }
    );
  });
}

function hasTechnicalContent(details) {
  return Boolean(
    details.initialAccess ||
      details.attackVector ||
      details.malwareFamily ||
      details.ransomwareGroup ||
      details.exploitedCves.length ||
      details.cveEnrichment.length ||
      details.mitreTechniques.length ||
      details.affectedSystems.length ||
      details.impactNotes ||
      details.postMortems.length,
  );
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
  const sources = parseInsertRows(sql, "sources").map((row) => ({
    id: row[0],
    publisher: row[1],
    domain: row[2],
    feedUrl: row[3],
    isDemo: row[10],
  }));
  const articles = parseInsertRows(sql, "articles").map((row) => ({
    id: row[0],
    sourceId: row[1],
    canonicalUrl: row[2],
    title: row[4],
    publishedAt: row[6],
    fetchedAt: row[9],
    isDemo: row[13],
  }));
  const incidents = parseInsertRows(sql, "incidents").map((row) => ({
    id: row[0],
    slug: row[1],
    publicationState: row[3],
    status: row[4],
    disclosedOn: row[5],
    attackOn: row[8],
    eventTypes: row[10] ?? [],
    severityRationale: row[11],
    summary: row[12],
    isDemo: row[13],
  }));
  const redirects = parseInsertRows(sql, "public_code_redirects").map((row) => ({
    retiredCode: row[0],
    retiredSlug: row[1],
    kind: row[2],
    survivorId: row[3],
    survivorCode: row[4],
    survivorSlug: row[5],
    reason: row[6],
  }));
  const incidentCodes = assignIncidentCodes(incidents);
  const reportCodes = assignReportCodes(articles);
  const incidentBySlug = new Map(incidents.map((incident) => [incident.slug, incident]));
  const survivorByRetiredId = new Map();
  for (const redirect of redirects) {
    const retired = incidentBySlug.get(redirect.retiredSlug);
    const survivor = incidentBySlug.get(redirect.survivorSlug);
    if (retired && survivor) survivorByRetiredId.set(retired.id, survivor.id);
  }
  const remapIncidentId = (incidentId) => survivorByRetiredId.get(incidentId) || incidentId;
  const markets = parseInsertRows(sql, "incident_markets").map((row) => ({
    incidentId: row[0],
    market: row[1],
  }));
  const incidentOrgs = parseInsertRows(sql, "incident_organisations").map((row) => ({
    incidentId: row[0],
    organisationId: row[1],
  }));
  const incidentArticles = parseInsertRows(sql, "incident_articles").map((row) => ({
    incidentId: remapIncidentId(row[0]),
    articleId: row[1],
  }));
  const assertions = parseInsertRows(sql, "assertions").map((row) => ({
    id: row[0],
    incidentId: remapIncidentId(row[1]),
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
  assertRealCorpus({ sources, organisations, articles, incidents });
  return {
    source: "apps/web/data/real-incidents.sql",
    organisations,
    articles,
    incidents,
    markets,
    incidentOrgs,
    incidentArticles,
    assertions,
    evidence,
    redirects,
    incidentCodes,
    reportCodes,
  };
}

function assertRealCorpus({ sources, organisations, articles, incidents }) {
  const demoRows = [
    ...sources.filter((row) => row.isDemo !== false).map((row) => `source:${row.id}`),
    ...organisations.filter((row) => row.isDemo !== false).map((row) => `organisation:${row.slug}`),
    ...articles.filter((row) => row.isDemo !== false).map((row) => `article:${row.id}`),
    ...incidents.filter((row) => row.isDemo !== false).map((row) => `incident:${row.slug}`),
  ];
  if (demoRows.length) {
    throw new Error(`real-incidents.sql contains demo rows: ${demoRows.slice(0, 8).join(", ")}`);
  }
  const fictional = [
    ...articles.filter((row) => /example\.org/i.test(row.canonicalUrl)).map((row) => row.canonicalUrl),
    ...incidents.filter((row) => /harbourline|fixture|example\.org/i.test(`${row.slug} ${row.summary}`)).map((row) => row.slug),
    ...organisations.filter((row) => /harbourline|example\.org/i.test(`${row.slug} ${row.name}`)).map((row) => row.slug),
  ];
  if (fictional.length) {
    throw new Error(`real-incidents.sql contains fictional demo identifiers: ${fictional.slice(0, 8).join(", ")}`);
  }
}

function citationFor(row, assertion, article, reportCodes) {
  return {
    locator: row.locator,
    stance: row.stance,
    predicate: assertion?.predicate ?? "",
    value: assertion?.value ?? "",
    title: article?.title ?? "",
    url: article?.canonicalUrl ?? "",
    publisher: publisherFor(article),
    reportCode: article ? reportCodes.get(article.id) || "" : "",
  };
}

function technicalDetailsFor(incidentAssertions, evidenceByAssertion, articleById) {
  const details = emptyTechnicalDetails();
  const impact = [];
  for (const assertion of incidentAssertions) {
    const value = String(assertion.value || "").trim();
    if (!value) continue;
    if (assertion.predicate === "initial_access" && !details.initialAccess) details.initialAccess = value;
    if (assertion.predicate === "attack_vector" && !details.attackVector) details.attackVector = value;
    if (assertion.predicate === "malware_family" && !details.malwareFamily) details.malwareFamily = value;
    if (assertion.predicate === "ransomware_group" && !details.ransomwareGroup) details.ransomwareGroup = value;
    if (assertion.predicate === "exploited_cve" && CVE_RE.test(value)) {
      details.exploitedCves.push(value.toUpperCase());
    }
    if (assertion.predicate === "mitre_technique") {
      const technique = parseTechnique(value, assertion.mode);
      if (technique && !details.mitreTechniques.some((row) => row.id === technique.id)) {
        details.mitreTechniques.push(technique);
      }
    }
    if (assertion.predicate === "affected_systems") details.affectedSystems.push(value);
    if (assertion.predicate === "impact_notes") impact.push(value);
    if (assertion.predicate === "postmortem") {
      const evidenceRows = evidenceByAssertion.get(assertion.id) ?? [];
      const article = evidenceRows[0] ? articleById.get(evidenceRows[0].articleId) : null;
      details.postMortems.push({
        title: article?.title || "Official post-mortem",
        url: article?.canonicalUrl || "",
        publisher: publisherFor(article),
        summary: value,
      });
    }
  }
  details.exploitedCves = unique(details.exploitedCves);
  details.affectedSystems = unique(details.affectedSystems);
  details.impactNotes = impact.join(" ");
  if (!details.attackVector && details.initialAccess) details.attackVector = details.initialAccess;
  return details;
}

function buildExport(corpus, catalog, crawlSources) {
  const countryGeo = loadCountryGeo();
  const orgById = new Map(corpus.organisations.map((org) => [org.id, org]));
  const articleById = new Map(corpus.articles.map((article) => [article.id, article]));
  const assertionById = new Map(corpus.assertions.map((row) => [row.id, row]));
  const evidenceByAssertion = new Map();
  for (const row of corpus.evidence) {
    const list = evidenceByAssertion.get(row.assertionId) ?? [];
    list.push(row);
    evidenceByAssertion.set(row.assertionId, list);
  }
  const assertionsByIncident = new Map();
  for (const assertion of corpus.assertions) {
    const list = assertionsByIncident.get(assertion.incidentId) ?? [];
    list.push(assertion);
    assertionsByIncident.set(assertion.incidentId, list);
  }

  const publishedIncidents = corpus.incidents.filter((incident) => incident.publicationState === "published");
  const incidents = publishedIncidents.map((incident) => {
    const orgIds = corpus.incidentOrgs
      .filter((row) => row.incidentId === incident.id)
      .map((row) => row.organisationId);
    const orgs = orgIds.map((id) => orgById.get(id)).filter(Boolean);
    const marketCodes = normalizeMarkets(
      corpus.markets.filter((row) => row.incidentId === incident.id).map((row) => row.market),
    );
    const articleIds = [
      ...new Set(
        corpus.incidentArticles.filter((row) => row.incidentId === incident.id).map((row) => row.articleId),
      ),
    ];
    const sources = [];
    const seenSourceUrls = new Set();
    for (const id of articleIds) {
      const article = articleById.get(id);
      if (!article || seenSourceUrls.has(article.canonicalUrl)) continue;
      seenSourceUrls.add(article.canonicalUrl);
      sources.push({
        title: article.title,
        url: article.canonicalUrl,
        publisher: publisherFor(article),
        reportCode: corpus.reportCodes.get(article.id) || "",
      });
    }
    const incidentAssertions = assertionsByIncident.get(incident.id) ?? [];
    const citations = corpus.evidence
      .filter((row) => assertionById.get(row.assertionId)?.incidentId === incident.id)
      .map((row) =>
        citationFor(row, assertionById.get(row.assertionId), articleById.get(row.articleId), corpus.reportCodes),
      );
    const technicalDetails = technicalDetailsFor(incidentAssertions, evidenceByAssertion, articleById);
    const actors = unique(
      normalizeActors(
        incidentAssertions.filter((row) => row.predicate === "actor").map((row) => String(row.value || "").trim()),
      ),
    );
    const cves = unique([
      ...technicalDetails.exploitedCves,
      ...incidentAssertions
        .filter((row) => row.predicate === "cve")
        .map((row) => String(row.value || "").trim().toUpperCase())
        .filter((value) => CVE_RE.test(value)),
    ]);
    technicalDetails.exploitedCves = cves;
    technicalDetails.cveEnrichment = enrichCves(cves, catalog);
    const taxonomy = technicalDetails.mitreTechniques.map((term) => ({
      type: term.type,
      id: term.id,
      label: term.label,
      mode: term.mode,
    }));
    const severityAssertion = incidentAssertions.find((row) => row.predicate === "severity");
    const severityValue = String(severityAssertion?.value || "")
      .trim()
      .toLowerCase();
    const severity = SEVERITY_CODES.has(severityValue) ? severityValue : "";
    const affectedIndividuals = parseAffectedIndividuals(incidentAssertions);
    const affectedIndividualsNote = affectedIndividuals
      ? String(
          incidentAssertions.find((row) => row.predicate === "affected_individuals_note")?.value || "",
        ).trim()
      : "";
    const record = {
      id: incident.slug,
      incidentCode: corpus.incidentCodes.get(incident.id) || "",
      name: orgs[0]?.name ?? incident.slug,
      markets: normalizeMarkets(marketCodes),
      sectors: normalizeSectors([...new Set(orgs.map((org) => org.sector).filter(Boolean))]),
      eventTypes: normalizeEventTypes(incident.eventTypes),
      severity,
      confidence: confidenceFromStatus(incident.status),
      occurredAt: incident.disclosedOn,
      summary: incident.summary,
      sources,
      taxonomy,
      actors,
      cves,
      geo: marketCodes.map((market) => ({
        market,
        lat: countryGeo[market]?.lat ?? null,
        lon: countryGeo[market]?.lon ?? null,
      })),
      status: incident.status,
      severityRationale: incident.severityRationale,
      organisations: orgs.map((org) => ({ id: org.slug, name: org.name, sector: normalizeSector(org.sector) })),
      citations,
      technicalDetails: hasTechnicalContent(technicalDetails) ? technicalDetails : emptyTechnicalDetails(),
      affectedIndividuals,
      affectedIndividualsNote,
    };
    return {
      ...record,
      controlCategories: classifyControlCategories(record),
    };
  }).filter((incident) => incident.markets.some((code) => JPAC_MARKET_SET.has(code)))
    .map((incident) => ({
      ...incident,
      markets: incident.markets.filter((code) => JPAC_MARKET_SET.has(code)),
      geo: incident.geo.filter((row) => JPAC_MARKET_SET.has(row.market)),
    }));

  const extraMarketCodes = [
    ...new Set(incidents.flatMap((incident) => incident.markets).filter((code) => !JPAC_MARKETS.includes(code))),
  ].sort();
  const marketCodes = [...JPAC_MARKETS, ...extraMarketCodes];
  const markets = marketCodes.map((code) => {
    const meta = countryGeo[code] ?? { name: code, lat: null, lon: null };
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
      meta: { occurredAt: incident.occurredAt, eventTypes: incident.eventTypes, incidentCode: incident.incidentCode },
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
    for (const sector of incident.sectors) {
      const sectorId = `sector:${sector}`;
      addNode({
        id: sectorId,
        type: "sector",
        label: sector,
        meta: { sector },
      });
      edges.push({
        source: `incident:${incident.id}`,
        target: sectorId,
        type: "in-sector",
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
    for (const actor of incident.actors) {
      const actorId = `actor:${actor}`;
      addNode({
        id: actorId,
        type: "actor",
        label: actor,
        meta: { actor },
      });
      edges.push({
        source: `incident:${incident.id}`,
        target: actorId,
        type: "attributed-actor",
        weight: 1,
      });
    }
    for (const term of incident.taxonomy) {
      const termId = `taxonomy:${term.type}:${term.id}`;
      addNode({
        id: termId,
        type: "taxonomy",
        label: term.label || term.id,
        meta: { taxonomyType: term.type, termId: term.id, mode: term.mode || "" },
      });
      edges.push({
        source: `incident:${incident.id}`,
        target: termId,
        type: "documented-technique",
        weight: 1,
      });
    }
    for (const category of incident.controlCategories || []) {
      const categoryId = String(category || "").trim();
      if (!categoryId) continue;
      addNode({
        id: `control:${categoryId}`,
        type: "controlCategory",
        label: controlCategoryLabel(categoryId),
        meta: { category: categoryId },
      });
      edges.push({
        source: `incident:${incident.id}`,
        target: `control:${categoryId}`,
        type: "control-category",
        weight: 1,
      });
    }
    for (const enrichment of incident.technicalDetails.cveEnrichment) {
      const cveId = `cve:${enrichment.id}`;
      addNode({
        id: cveId,
        type: "cve",
        label: enrichment.id,
        meta: {
          cve: enrichment.id,
          vendor: enrichment.vendor,
          product: enrichment.product,
          cvssScore: enrichment.cvssScore,
          kevDate: enrichment.kevDate,
          epssScore: enrichment.epssScore,
        },
      });
      edges.push({
        source: `incident:${incident.id}`,
        target: cveId,
        type: "cve",
        weight: 1,
      });
    }
  }

  const cveVictims = new Map();
  for (const incident of incidents) {
    for (const cve of incident.cves) {
      const list = cveVictims.get(cve) ?? [];
      list.push(incident.id);
      cveVictims.set(cve, list);
    }
  }
  for (const [cve, victims] of cveVictims) {
    if (victims.length < 2) continue;
    const campaignId = `campaign:${cve}`;
    addNode({
      id: campaignId,
      type: "campaign",
      label: `${cve} campaign`,
      meta: { cve, victimCount: victims.length },
    });
    for (const incidentId of victims) {
      edges.push({
        source: `incident:${incidentId}`,
        target: campaignId,
        type: "cve-campaign",
        weight: victims.length,
      });
    }
  }

  addCrossCategoryEdges(incidents, nodes, edges);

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
    schemaVersion: "1.5.0",
    source: corpus.source,
    sourceCount: crawlSources.length,
    redirects: corpus.redirects.filter((row) => incidents.some((incident) => incident.id === row.survivorSlug)),
    notes: [
      "incidentCode and reportCode are permanent public citations. Internal UUID primary keys stay unpublished.",
      "Retired incident codes redirect to the surviving incident after a reviewed merge.",
      "Severity is empty when the source records do not code a severity value.",
      "Actors, CVEs, and taxonomy stay empty when those fields are not present.",
      "CISA KEV, NVD and EPSS scores enrich only CVEs named on a published incident.",
      "Unlinked global CVE catalogs are not exported for the observatory UI.",
      "technicalDetails is assembled only from evidenced assertions. Empty fields stay empty.",
      "MITRE ATT&CK terms are labelled observed or inferred and are never invented as official equivalences.",
      "Actor nodes appear in graph.json only when actor fields are populated.",
      "graph.json includes weighted cross-category edges derived only from co-occurrence on published incidents. Sector-event and market-sector links keep a weight floor of 2 on the full export so the category graph stays readable.",
      "geo coordinates are country or observatory-market centroids, not incident locations.",
      "confidence is derived from the published status field: confirmed=high, reported=medium, claimed=low.",
      "Claimed ransomware leak-site allegations stay distinct from confirmed breaches.",
      "UMD Cyber Events Database rows keep cited source URLs and named actors when the workbook provides them.",
      "The exported corpus contains only real published incidents. Demo rows are rejected rather than hidden by a toggle.",
      "controlCategories lists evidenced Cloud / CSPM, Endpoint / EDR, Network, Application, Identity / IAM, and Third-Party / Supply Chain labels. Cloud / CSPM covers stated cloud platforms, containers, object storage, cloud databases, and SaaS tenants. Incidents with no stated vector or surface stay empty.",
      "affectedIndividuals is a positive integer only when a cited report states a people count. Unstated counts stay null.",
      "The published static observatory export is JPAC-only. Incidents with no JPAC market stay in apps/web/data/real-incidents.sql and are omitted from the JSON files. Public INC-YYYY-NNNN and RPT-YYYY-NNNN codes stay assigned from the full SQL corpus.",
      "sources.json lists configured crawl sources from sources/candidates.json, sources/health-check.json, and the recorded UMD CISSM dataset. Status is active, partial, or unavailable from the latest health check.",
    ],
  };

  return { incidents, markets, graph: { nodes, edges }, timeline, meta, sources: crawlSources };
}

function addCrossCategoryEdges(incidents, nodes, edges) {
  const edgeSeen = new Set(edges.map((edge) => `${edge.source}|${edge.target}|${edge.type}`));
  const counts = new Map();
  const bump = (type, source, target) => {
    if (!source || !target || source === target) return;
    const key = `${type}\0${source}\0${target}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };

  for (const incident of incidents) {
    const organisations = (incident.organisations || [])
      .map((org) => ({
        id: org.id ? `organisation:${org.id}` : "",
        sector: String(org.sector || "").trim(),
      }))
      .filter((org) => org.id);
    for (const actor of incident.actors || []) {
      const actorId = `actor:${actor}`;
      for (const sector of incident.sectors || []) bump("targets-sector", actorId, `sector:${sector}`);
      for (const market of incident.markets || []) bump("active-in", actorId, `market:${market}`);
      for (const eventType of incident.eventTypes || []) bump("uses-method", actorId, `event:${eventType}`);
      for (const org of organisations) bump("targeted", actorId, org.id);
      for (const cve of incident.cves || []) bump("exploits", actorId, `cve:${cve}`);
      for (const term of incident.taxonomy || []) bump("uses-technique", actorId, `taxonomy:${term.type}:${term.id}`);
    }
    for (const org of organisations) {
      const sectors = org.sector ? [org.sector] : incident.sectors || [];
      for (const sector of sectors) bump("in-sector", org.id, `sector:${sector}`);
      for (const market of incident.markets || []) bump("based-in", org.id, `market:${market}`);
    }
    for (const eventType of incident.eventTypes || []) {
      for (const category of incident.controlCategories || []) {
        const categoryId = String(category || "").trim();
        if (categoryId) bump("mitigated-by", `event:${eventType}`, `control:${categoryId}`);
      }
    }
    for (const sector of incident.sectors || []) {
      for (const eventType of incident.eventTypes || []) bump("exposed-to", `sector:${sector}`, `event:${eventType}`);
      for (const market of incident.markets || []) bump("affected-sector", `market:${market}`, `sector:${sector}`);
    }
  }

  const nodeIds = new Set(nodes.map((node) => node.id));
  const denseMin = incidents.length > 24 ? 2 : 1;
  const alwaysKeep = new Set([
    "targets-sector",
    "active-in",
    "uses-method",
    "targeted",
    "exploits",
    "uses-technique",
    "in-sector",
    "based-in",
    "mitigated-by",
  ]);
  for (const [key, weight] of counts) {
    const [type, source, target] = key.split("\0");
    const minWeight = alwaysKeep.has(type) ? 1 : denseMin;
    if (weight < minWeight) continue;
    if (!nodeIds.has(source) || !nodeIds.has(target)) continue;
    const edgeKey = `${source}|${target}|${type}`;
    if (edgeSeen.has(edgeKey)) continue;
    edgeSeen.add(edgeKey);
    edges.push({ source, target, type, weight });
  }
}

function writeJson(name, data) {
  writeFileSync(join(outDir, name), `${JSON.stringify(data, null, 2)}\n`);
}

mkdirSync(outDir, { recursive: true });
const catalog = parseSnapshotCatalog(readFileSync(snapshotPath, "utf8"));
const crawlSources = loadCrawlSources(repoRoot);
const exported = buildExport(loadRealCorpus(), catalog, crawlSources);
writeJson("incidents.json", exported.incidents);
writeJson("markets.json", exported.markets);
writeJson("graph.json", exported.graph);
writeJson("timeline.json", exported.timeline);
writeJson("sources.json", exported.sources);
writeJson("meta.json", exported.meta);
console.log(
  `Exported ${exported.meta.incidentCount} incidents, ${exported.meta.marketCount} markets, and ${exported.meta.sourceCount} crawl sources to ${outDir}`,
);
