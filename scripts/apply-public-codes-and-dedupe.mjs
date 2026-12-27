#!/usr/bin/env node
/**
 * Apply confirmed UMD duplicate merges and write permanent public codes
 * into apps/web/data/real-incidents.sql. Safe to re-run.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assignIncidentCodes,
  assignReportCodes,
  parseInsertRows,
} from "../apps/observatory/scripts/public-codes.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const sqlPath = join(repoRoot, "apps/web/data/real-incidents.sql");
const BEGIN = "-- BEGIN public-codes-and-dedupe";
const END = "-- END public-codes-and-dedupe";

const MERGES = [
  {
    survivorId: "736d06a4-e218-5487-9b62-24df073c3819",
    survivorSlug: "umd-south-korean-construction-trade-organization-2024-01-05-eca507c1",
    retiredId: "5e702261-4ff5-57b7-b88f-85d9b8cfc92b",
    retiredSlug: "umd-south-korean-construction-trade-organization-2024-01-15-j0pyfuok",
    mergeId: "0d1e0000-0000-4000-8000-00000000d001",
    reason: "Confirmed UMD duplicate: identical summary and BleepingComputer URL.",
    summary: null,
  },
  {
    survivorId: "986bf6cf-382d-5608-bce4-8338d78c2694",
    survivorSlug: "umd-updoc-2026-08-05-oxc09140",
    retiredId: "c640b803-fba7-5f5e-93ca-28114d364c0f",
    retiredSlug: "umd-updoc-2026-08-07-p4N8sK2v",
    mergeId: "0d1e0000-0000-4000-8000-00000000d002",
    reason: "Confirmed UMD duplicate: same 31 July 2026 third-party breach reported by DataBreaches.net and The Cyber Express.",
    summary:
      "Updoc detected a brief period of unauthorized access on July 31, 2026 to a third-party system used to support its operations. Contact information belonging to some account holders may have been accessed, including names, email addresses, and postal addresses. Updoc stated that its own systems were not accessed, immediately blocked the unauthorized access, and found no evidence of further unauthorized activity. A later report added that health, financial, and payment information were not involved.",
  },
  {
    survivorId: "77976d94-ee9c-5ed8-aeb5-6551a721836e",
    survivorSlug: "umd-go2-health-2026-07-21-c5e18a7f",
    retiredId: "b6fe76ab-5005-5af2-aea5-81702705f14c",
    retiredSlug: "umd-go2-health-2026-08-01-conrbxge",
    mergeId: "0d1e0000-0000-4000-8000-00000000d003",
    reason: "Confirmed UMD duplicate: same 24 April 2026 email phishing breach reported by ABC News and DataBreaches.net.",
    summary:
      "A phishing attack enabled unauthorized access to GO2 Health's main email mailbox on April 24, 2026. The clinic engaged specialists, contained the incident, reset credentials associated with delegated mailbox access, notified the Office of the Australian Information Commissioner on May 18, and began notifying affected patients on July 16. Automatic archiving limited exposed email to the preceding 12 months, and the primary patient-information system was not accessed. A later report said information in the mailbox may have included some patients' Department of Veterans' Affairs identification numbers.",
  },
];

function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function stripGeneratedBlock(sql) {
  const start = sql.indexOf(BEGIN);
  const end = sql.indexOf(END);
  if (start === -1 || end === -1) return sql.trimEnd() + "\n";
  return (sql.slice(0, start) + sql.slice(end + END.length)).trimEnd() + "\n";
}

function markRetiredInserts(sql) {
  let next = sql;
  for (const merge of MERGES) {
    next = next.replace(
      `'${merge.retiredSlug}', 1, 'published'`,
      `'${merge.retiredSlug}', 1, 'withdrawn'`,
    );
    next = next.replaceAll(`, '${merge.retiredId}', '`, `, '${merge.survivorId}', '`);
    if (merge.summary) {
      const survivorInsert = next.match(
        new RegExp(`\\('${merge.survivorId}', '${merge.survivorSlug}'[\\s\\S]*?false, ARRAY\\[\\]::text\\[\\]\\)`),
      );
      if (!survivorInsert) {
        throw new Error(`Could not find survivor insert for ${merge.survivorSlug}`);
      }
      const rewritten = survivorInsert[0].replace(
        /', '(?:[^']|'')*', false, ARRAY\[\]::text\[\]\)$/,
        `', '${merge.summary.replace(/'/g, "''")}', false, ARRAY[]::text[])`,
      );
      next = next.replace(survivorInsert[0], rewritten);
    }
  }
  return next;
}

function valuesList(pairs) {
  return pairs.map(([id, code]) => `  (${sqlString(id)}::uuid, ${sqlString(code)})`).join(",\n");
}

function schemaSql() {
  return `
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS public_code text;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS public_code text;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS public_code text;

CREATE UNIQUE INDEX IF NOT EXISTS incidents_public_code_uidx
  ON incidents (public_code) WHERE public_code IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS articles_public_code_uidx
  ON articles (public_code) WHERE public_code IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS reports_public_code_uidx
  ON reports (public_code) WHERE public_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS public_code_redirects (
  retired_code text PRIMARY KEY,
  retired_slug text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('incident', 'article', 'report')),
  survivor_id uuid NOT NULL,
  survivor_code text NOT NULL,
  survivor_slug text NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE VIEW public_incidents AS
SELECT i.id, i.slug, i.current_revision, i.status, i.disclosed_on, i.disclosed_precision,
       i.disclosed_tz, i.attack_on, i.discovered_on, i.ingested_at, i.event_types,
       i.severity_rationale, i.summary, i.is_demo, i.public_code
FROM incidents i
WHERE i.publication_state = 'published'
  AND i.status <> 'retracted'
  AND demo_visible(i.is_demo);

CREATE OR REPLACE VIEW public_articles AS
SELECT a.id, a.canonical_url, a.original_url, a.title, a.original_language,
       a.published_at, a.published_tz, a.published_precision, a.syndication_family, a.source_role,
       a.public_code
FROM articles a
WHERE demo_visible(a.is_demo)
  AND EXISTS (
    SELECT 1 FROM incident_articles ia
    JOIN public_incidents i ON i.id = ia.incident_id
    WHERE ia.article_id = a.id
  );
`.trim();
}

function mergeSql(incidentCodes) {
  const lines = [];
  for (const merge of MERGES) {
    const survivorCode = incidentCodes.get(merge.survivorId);
    const retiredCode = incidentCodes.get(merge.retiredId);
    if (!survivorCode || !retiredCode) {
      throw new Error(`Missing codes for merge ${merge.retiredSlug}`);
    }
    lines.push(`-- Merge ${merge.retiredSlug} into ${merge.survivorSlug}`);
    lines.push(`INSERT INTO incident_articles (incident_id, article_id)
SELECT ${sqlString(merge.survivorId)}::uuid, article_id
FROM incident_articles
WHERE incident_id = ${sqlString(merge.retiredId)}::uuid
ON CONFLICT DO NOTHING;`);
    lines.push(`UPDATE assertions
SET incident_id = ${sqlString(merge.survivorId)}::uuid
WHERE incident_id = ${sqlString(merge.retiredId)}::uuid;`);
    if (merge.summary) {
      lines.push(`UPDATE incidents
SET summary = ${sqlString(merge.summary)}
WHERE id = ${sqlString(merge.survivorId)}::uuid;`);
    }
    lines.push(`UPDATE incidents
SET publication_state = 'withdrawn'
WHERE id = ${sqlString(merge.retiredId)}::uuid;`);
    lines.push(`INSERT INTO merges (id, source_incident_id, target_incident_id, redirect_slug, undo, active, actor, created_at)
SELECT ${sqlString(merge.mergeId)}::uuid, ${sqlString(merge.retiredId)}::uuid, ${sqlString(merge.survivorId)}::uuid,
       ${sqlString(merge.retiredSlug)}, '{"retired":true}'::jsonb, true, 'reviewed-dedupe', '2026-12-27 08:00:00+00'
WHERE NOT EXISTS (SELECT 1 FROM merges WHERE id = ${sqlString(merge.mergeId)}::uuid);`);
    lines.push(`INSERT INTO public_code_redirects (retired_code, retired_slug, kind, survivor_id, survivor_code, survivor_slug, reason)
VALUES (${sqlString(retiredCode)}, ${sqlString(merge.retiredSlug)}, 'incident', ${sqlString(merge.survivorId)}, ${sqlString(survivorCode)}, ${sqlString(merge.survivorSlug)}, ${sqlString(merge.reason)})
ON CONFLICT (retired_code) DO UPDATE SET
  retired_slug = EXCLUDED.retired_slug,
  survivor_id = EXCLUDED.survivor_id,
  survivor_code = EXCLUDED.survivor_code,
  survivor_slug = EXCLUDED.survivor_slug,
  reason = EXCLUDED.reason;`);
  }
  return lines.join("\n\n");
}

const original = stripGeneratedBlock(readFileSync(sqlPath, "utf8"));
const withRetired = markRetiredInserts(original);
const incidents = parseInsertRows(withRetired, "incidents").map((row) => ({
  id: row[0],
  slug: row[1],
  publicationState: row[3],
  disclosedOn: row[5],
  attackOn: row[8],
}));
const articles = parseInsertRows(withRetired, "articles").map((row) => ({
  id: row[0],
  canonicalUrl: row[2],
  publishedAt: row[6],
  fetchedAt: row[9],
}));
if (incidents.length < 900) {
  throw new Error(`Expected the reviewed incident corpus, found ${incidents.length} incident rows`);
}

const incidentCodes = assignIncidentCodes(incidents);
const reportCodes = assignReportCodes(articles);
const block = [
  BEGIN,
  "-- Hosted snapshot copies add public-code columns before the reviewed corpus UPDATEs run.",
  schemaSql(),
  "",
  "UPDATE incidents AS i SET public_code = v.code",
  "FROM (VALUES",
  valuesList([...incidentCodes.entries()]),
  ") AS v(id, code)",
  "WHERE i.id = v.id;",
  "",
  "UPDATE articles AS a SET public_code = v.code",
  "FROM (VALUES",
  valuesList([...reportCodes.entries()]),
  ") AS v(id, code)",
  "WHERE a.id = v.id;",
  "",
  mergeSql(incidentCodes),
  END,
  "",
].join("\n");

writeFileSync(sqlPath, `${withRetired.trimEnd()}\n\n${block}`);
console.log(
  `Wrote public codes for ${incidentCodes.size} incidents and ${reportCodes.size} reports; merged ${MERGES.length} duplicate pairs.`,
);
