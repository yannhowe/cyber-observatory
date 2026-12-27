# Relational design

The public Pages export reads `apps/web/data/real-incidents.sql` and publishes JAPAC incidents only. Permanent public codes are `INC-YYYY-NNNN` and `RPT-YYYY-NNNN`. Schema notes for the static JSON are in `apps/observatory/DATA_SCHEMA.md`. Ingest steps are in `INGEST.md`.



Implement versioned migrations and rollback or forward-recovery steps. Use stable IDs, UTC timestamps, original timezone and date precision. Use foreign keys, uniqueness constraints and composite indexes. Parenthesised fields are minimum logical requirements. Split tables further where useful.

| Tables | Key fields and relationships |
|---|---|
| markets, sources, source_markets | ISO market, language, publisher, canonical domain, permitted method, rights, approval, schedule, health |
| fetch_runs, articles | source, HTTP status, cursor, canonical URL, original URL, title, original language, published and fetched times, content hash, syndication family, permanent `public_code` (`RPT-YYYY-NNNN`). Unique article version by canonical URL and hash |
| incidents, incident_versions | UUID primary key, stable slug, permanent `public_code` (`INC-YYYY-NNNN`), current revision, event types, severity rationale, status, publication state, attack/discovery/first disclosure/ingestion dates, summary, revision reason. Unique incident and version number |
| organisations, aliases, incident_organisations, incident_markets | parent, alias locale, role, material impact evidence. Unique incident and market pair. Keep headquarters separate |
| assertions, evidence | subject, predicate, typed value, unit, observed/inferred mode, status, article version, locator, support or contradiction, reviewer, valid interval. Many evidence links per assertion |
| entities, edges | typed endpoints, relation, assertion or curated mapping reference, status, version. Cover actors, campaigns, products and technologies |
| frameworks, terms, mappings, incident_terms | scheme, release, external ID, tactic context, source, rationale, capability, evidence. Unique term per release and ID |
| vulnerabilities, score_history, incident_cves | CVE ID, CWE, vendor, product, advisory, CVSS version and vector, EPSS as-of and probability, KEV date, regional evidence |
| reviews, merges, audit_events, public_code_redirects | decision, actor, reason, prior and new revision, redirect, undo information. Retired public codes keep pointing at the surviving incident |
| jobs, backfill_windows, usage_ledger | idempotency key, lease, attempt, market, date window, provider, model, cost reservation, actual cost |
| reports, snapshots, snapshot_members, translations | period, filter JSON, metric version, as-of time, record revisions, citations, language, input hash, status, permanent report `public_code` |

Store attack vector, actor attribution, affected products, cloud involvement, sector, record and person counts, financial loss with currency, operational impact, remediation, recovery and regulatory implications as individually evidenced facts. Support ranges, unknown values and conflicting accounts. Preserve historical score values. Do not persist full article text.

## Shared query semantics

Build one parameterised scope query returning distinct approved incident IDs. Apply market and technique filters using EXISTS. Reuse this scope for charts, drill-down, reports and exports. Example for a selected market set and confirmed disclosures follows.

```sql
WITH scoped AS (
  SELECT i.id, i.disclosed_on
  FROM public_incidents i
  WHERE i.disclosed_on >= $1 AND i.disclosed_on < $2
    AND i.status = 'confirmed'
    AND EXISTS (SELECT 1 FROM public_incident_markets m
                WHERE m.incident_id = i.id AND m.market = ANY($3::text[]))
)
SELECT date_trunc('month', disclosed_on)::date AS month, count(*) AS incidents
FROM scoped GROUP BY 1 ORDER BY 1;
```

Define public_incidents as one current approved row per incident. Omit the market predicate when no market is selected. Index disclosure date and status, both directions of joins, graph endpoints, canonical URLs, due jobs and evidence references. Publish report snapshots with exact member revisions. Honour subsequent privacy removals even in snapshots.
