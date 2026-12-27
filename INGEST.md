# Incident ingest runbook

Operator and agent procedure for adding or updating reviewed incidents in the Open Directory of Cyber Incidents. Engineering rules stay in `AGENTS.md`. Source approval and reuse stay in `SOURCES.md`. SQL shape stays in `DATA_MODEL.md`. Exported JSON shape stays in `apps/observatory/DATA_SCHEMA.md`.

Metadata collection does not publish an incident. A collected title becomes a public row only after review against a public report. Keep the corpus real: no fictional demo incidents, no invented actors, CVEs, ATT&CK terms, severity, sectors, markets, or people counts.

## 1. Start from current `main`

```bash
git fetch origin main
git checkout main
git pull origin main
git checkout -b cursor/<descriptive-name>
```

Read `SOURCES.md`, `sources/candidates.json`, `sources/health-check.json`, and `sources/metadata-collection.json`. Recheck `AGENTS.md` facts before acting.

## 2. Check approved sources

Approved collection needs three things at once:

1. The publisher is listed in `sources/candidates.json`.
2. The latest `sources/health-check.json` row is `healthy`.
3. The publisher is in the `APPROVED` set inside `scripts/collect-metadata.py`.

A listed candidate is not collectable until the health check records availability, robots, and terms. Leave a source unavailable after HTTP 403 or 451. Leave it partial when terms are incomplete or restrict automated copying. Newly discovered sources need owner approval after a health and terms check.

On 27 December 2026 Yann approved personal non-commercial metadata collection of TWCERT/CC, CNA, Malay Mail, RNZ, and PDPC Singapore. Store title, URL, source, and published time. Keep a short reviewed summary with an outbound link. Do not store article bodies, PDPC decision text, leak-site descriptions, or stolen files. Local national news RSS is Tier-1 discovery. Replace a news lead with a company or regulator notice when one is available.

The collector allowlist on current `main` is:

SingCERT, CNA, PDPC, Malay Mail, MyCERT, CyberSecurity Malaysia, ANTARA, NPC Philippines, GMA SciTech, Philstar, Rappler, VnExpress, Tuoi Tre News, TWCERT/CC, TWCERT/CC TVN, HKCERT, GovCERT.HK, KrCERT/CC, PIPC, JPCERT/CC, JVN, IPA, NCO Japan, AusCERT, ACSC, NZ Privacy Commissioner, NCSC, RNZ, CamCERT, Phnom Penh Post, Cambodia Daily, RansomLook, DataBreaches.net, BleepingComputer, The Record, DataBreachToday Asia.

`scripts/collect-metadata.py` still skips a publisher whose health-check row is not `healthy`. RansomLook rows stay `claimed` and stay distinct from confirmed breaches.

Health check and metadata collection need local PostgreSQL. Bootstrap first:

```bash
./scripts/bootstrap.sh
worker/.venv/bin/python scripts/check-sources.py
worker/.venv/bin/python scripts/collect-metadata.py
```

`check-sources.py` writes `sources/health-check.json`. `collect-metadata.py` stores canonical URL, title, language, published time, content hash, and source role. It writes `sources/metadata-collection.json`. Neither script publishes incidents.

Fetch with the existing safety limits: approved hosts, private-address blocking, redirect limits, robots.txt, size and time limits, no script execution, no external XML entities. Do not bypass 403 or 451. Do not collect guessed feeds, third-party RSS mirrors, member portals, complaint files, or paywalled bodies.

The hosted Pages site and `ci / verify` do not need PostgreSQL. After review, the static export reads `apps/web/data/real-incidents.sql` directly.

## 3. Review a disclosure into SQL

Publish only a real disclosed incident supported by a public HTTP(S) report. Keep a short summary. Do not paste full article text.

### Deduplicate against existing rows

Before inserting, search `apps/web/data/real-incidents.sql` and `apps/observatory/public/data/incidents.json` for:

- the same canonical source URL
- the same organisation, market, and disclosure date
- organisation aliases
- RansomLook `misp_uuid`, group, and victim

Skip a duplicate. Attach a new citation to the surviving incident when the new report describes the same event. Do not merge rows unless the match is confirmed. Same-day distinct incidents stay separate.

Confirmed merges that must stay merged:

- construction trade organisation: keep `umd-south-korean-construction-trade-organization-2024-01-05-eca507c1` (`INC-2024-0003`); retired `INC-2024-0016`
- Updoc: keep `umd-updoc-2026-08-05-oxc09140` (`INC-2026-0203`); retired `INC-2026-0204`
- GO2 Health: keep `umd-go2-health-2026-07-21-c5e18a7f` (`INC-2026-0103`); retired `INC-2026-0104`

Keep separate: Mirae Asset Securities, Mitsui Sumitomo Insurance, KEPCO 2026-11-24 pair, undisclosed Philippine marine engineering company same-day pair.

### Public codes

Internal primary keys stay UUIDs. Public citations use `INC-YYYY-NNNN` and `RPT-YYYY-NNNN`. Format and uniqueness are checked by `apps/observatory/scripts/validate-data.mjs` using `INCIDENT_CODE_RE` and `REPORT_CODE_RE` from `apps/observatory/scripts/public-codes.mjs`.

Assignment rules:

- Incident year is `attack_on` when present, otherwise `disclosed_on`.
- Report year is `published_at` when present, otherwise `fetched_at`.
- `apps/observatory/scripts/export-static-data.mjs` assigns codes with `assignIncidentCodes` and `assignReportCodes`. Sort is year, then occurred or published time, then slug or canonical URL, then id.
- Codes are permanent. Do not renumber an existing row. Do not reuse a retired code. Retired codes stay in `public_code_redirects` and remain reserved.
- The next new code for a year is one more than the highest `INC-YYYY-NNNN` or `RPT-YYYY-NNNN` already assigned in `real-incidents.sql`, including retired codes.

On current `main` those maxima are `INC-2024-0152`, `INC-2025-0245`, `INC-2026-0549`, `RPT-2024-0112`, `RPT-2025-0184`, and `RPT-2026-0478`. Recheck the SQL before assigning. Retired gaps such as `INC-2024-0016`, `INC-2026-0104`, and `INC-2026-0204` are not free numbers.

After inserting a new published incident or article, add matching `UPDATE ... SET public_code` rows in the public-codes block of `real-incidents.sql`. Then export and confirm:

- every previously published `incidentCode` and `reportCode` is unchanged
- the new exported codes equal the SQL `public_code` values
- no existing code moved because a new earlier-dated row resorted the sequence

If any existing code would change, stop and keep the current codes.

### Canonical vocabulary

Write SQL labels that already match the exported vocabulary. `apps/observatory/scripts/taxonomy-normalize.mjs` and `apps/observatory/scripts/taxonomy-maps.json` fold casing, kebab-case slugs, and actor spelling. The exporter also splits semicolon compounds. `validate-data.mjs` then fails CI on:

- invalid slugs, dates, HTTP(S) URLs, or missing sources
- duplicate slugs or source URLs on the same incident
- missing or duplicate `INC-YYYY-NNNN` / `RPT-YYYY-NNNN` codes
- `affectedIndividuals` that is zero, negative, fractional, or non-numeric
- leading or trailing whitespace, unsplit `;`, kebab-case or lowercase event-type or sector slugs
- repeated tags on the same incident
- non-canonical event types, sectors, or actors
- case-insensitive or punctuation duplicates across the dataset
- a confirmed merge that is still published, or a keep-separate pair that is missing

Event types in the current export:

`Data Attack`, `Data Breach`, `Disruption`, `Disruptive`, `Exploitation of Application Server`, `Exploitation of End Hosts`, `Exploitation of Network Infrastructure`, `Exploitation of Sensors`, `Exploitive`, `External Denial of Service`, `Impersonation`, `Internal Denial of Service`, `Message Manipulation`, `Mixed`, `Physical Attack`, `Ransomware`, `Suspected Breach`, `Suspected Intrusion`, `Unauthorised Transfer`.

`Disruptive` is the UMD event category. `Disruption` is the reviewed operational-outage tag. Keep them distinct.

Reviewed organisation sectors in `taxonomy-maps.json` include `Aviation`, `Banking`, `Construction`, `Education`, `Energy`, `Finance and Insurance`, `Food`, `Government`, `Health Care and Social Assistance`, `Healthcare`, `Hospitality`, `Insurance`, `Media`, `Nonprofit`, `Professional Services`, `Research`, `Retail`, `Technology`, `Telecommunications`, `Travel`, and `Unspecified`. `Healthcare` stays distinct from `Health Care and Social Assistance`. UMD NAICS-style sector strings already in the corpus may stay as recorded. Do not invent a sector from a publisher headquarters.

Store markets as uppercase ISO-like codes. The published observatory covers the 27 JAPAC markets: JP, KR, TW, HK, MO, CN, SG, MY, ID, TH, VN, PH, KH, LA, MM, BN, TL, AU, NZ, IN, PK, BD, LK, NP, MN, PG, FJ. A reviewed row with no JAPAC market can stay in `real-incidents.sql` so public codes remain stable, and it stays out of the published JSON. Industry maps to recorded organisation sectors. Location maps to recorded incident markets.

Actor names in `taxonomy-maps.json` include `ByteToBreach`, `Direwolf`, `Nullsec Philippines`, `SETTRA`, `Brain Cipher`, and `Happy Go Lucky PH`. Add an actor only when a credible public source names one. Keep actor claims separate from assessed attribution.

`controlCategories` are assigned at export from evidenced summary, assertion, event-type, or technical-detail statements. Ids stay kebab-case: `cloud-cspm`, `endpoint-edr`, `network`, `application`, `identity-iam`, `third-party`. Do not invent a category from impact alone.

### Empty fields

Leave these empty or null when the cited report does not state them:

- `attack_on`, `discovered_on`
- `severity` assertion and any fabricated severity code
- `actor`, `cve` / `exploited_cve`, `mitre_technique`
- `affected_individuals` and `affected_individuals_note`
- `initial_access`, `attack_vector`, `malware_family`, `ransomware_group`, `affected_systems`, `impact_notes`, `postmortem`

`affected_individuals` is a positive integer only when a cited summary, impact note, or official notice states a count of affected individuals, people, or customers. Never estimate.

Record `status` as `confirmed`, `reported`, or `claimed`. RansomLook leak-site rows stay `claimed`. `publication_state` for a public row is `published`. `is_demo` is `false`.

## 4. Worked SQL template

Copy this block into `apps/web/data/real-incidents.sql` after the last related insert, or append a new insert group in the same shape. Replace every placeholder. Delete optional statements the report does not support. Do not paste this template into the published corpus without a real reviewed disclosure.

If the publisher is already cited, reuse its `sources.id` and skip the source insert. If the publisher is new, insert the source row and also add it to `apps/web/data/real-incident-sources.sql` so a clean bootstrap can load the citation.

```sql
-- TEMPLATE ONLY. Not a published incident. Fill placeholders from a reviewed public report.

INSERT INTO sources (id, publisher, canonical_domain, feed_url, method, language, rights, approval, health, notes, is_demo) VALUES
  ('<SOURCE_UUID>', '<PUBLISHER>', '<CANONICAL_DOMAIN>', '<FEED_OR_NOTICE_URL>', 'html', '<LANG>', 'metadata-only', 'approved', 'healthy', 'Public incident notice reviewed for publication', false)
ON CONFLICT (canonical_domain, feed_url) DO NOTHING;

INSERT INTO source_markets (source_id, market) VALUES
  ('<SOURCE_UUID>', '<MARKET>')
ON CONFLICT DO NOTHING;

INSERT INTO organisations (id, slug, name, headquarters_market, sector, is_demo) VALUES
  ('<ORG_UUID>', '<org-slug>', '<ORG_NAME>', '<MARKET>', '<CANONICAL_SECTOR>', false);
  -- reuse an existing organisation id when the victim is already in the corpus
  -- sector must be a canonical label such as Healthcare or Finance and Insurance

INSERT INTO articles (id, source_id, canonical_url, original_url, title, original_language, published_at, published_tz, published_precision, fetched_at, content_hash, syndication_family, source_role, is_demo) VALUES
  ('<ARTICLE_UUID>', '<SOURCE_UUID>', '<CANONICAL_URL>', '<CANONICAL_URL>', '<REPORT_TITLE>', '<LANG>', '<PUBLISHED_AT>+00', '<SOURCE_TZ>', 'day', '<FETCHED_AT>+00', '<CONTENT_HASH>', NULL, 'report', false);
  -- source_role: report | advisory | claim
  -- published_precision: day | minute
  -- store title and URL only; do not store article body

INSERT INTO incidents (id, slug, current_revision, publication_state, status, disclosed_on, disclosed_precision, disclosed_tz, attack_on, discovered_on, event_types, severity_rationale, summary, is_demo, sensitivity_flags) VALUES
  ('<INCIDENT_UUID>', '<incident-slug>', 1, 'published', '<confirmed|reported|claimed>', '<YYYY-MM-DD>', 'day', '<SOURCE_TZ>', NULL, NULL, ARRAY['<CANONICAL_EVENT_TYPE>'], '<short severity rationale from the source>', '<short reviewed summary with no full article text>', false, ARRAY[]::text[]);
  -- attack_on and discovered_on stay NULL when unstated
  -- event_types use Title Case labels; never kebab-case; never a semicolon compound
  -- do not invent a severity code on this row

INSERT INTO incident_versions (incident_id, version, status, publication_state, summary, revision_reason, created_at)
SELECT id, 1, status, publication_state, summary, 'initial publication from public report', '<CREATED_AT>+00'
FROM incidents WHERE slug = '<incident-slug>';

INSERT INTO incident_markets (incident_id, market, material_impact, headquarters_only) VALUES
  ('<INCIDENT_UUID>', '<MARKET>', true, false);
  -- add one row per evidenced market; do not infer a market from the publisher alone

INSERT INTO incident_organisations (incident_id, organisation_id) VALUES
  ('<INCIDENT_UUID>', '<ORG_UUID>');

INSERT INTO incident_articles (incident_id, article_id) VALUES
  ('<INCIDENT_UUID>', '<ARTICLE_UUID>');

INSERT INTO assertions (id, incident_id, predicate, value_text, mode, status) VALUES
  ('<ASSERTION_UUID>', '<INCIDENT_UUID>', '<impact_predicate>', '<short evidenced impact>', 'observed', 'active');
  -- required: one evidenced impact assertion such as data_accessed, unauthorised_access, service_disruption, suspected_breach, ransomware_claim

-- OPTIONAL evidenced assertions. Omit the whole statement when the report is silent.
-- INSERT INTO assertions (id, incident_id, predicate, value_text, mode, status) VALUES
--   ('<ACTOR_ASSERTION_UUID>', '<INCIDENT_UUID>', 'actor', '<NAMED_ACTOR>', 'observed', 'active'),
--   ('<ACCESS_ASSERTION_UUID>', '<INCIDENT_UUID>', 'initial_access', '<stated initial access>', 'observed', 'active'),
--   ('<VECTOR_ASSERTION_UUID>', '<INCIDENT_UUID>', 'attack_vector', '<stated attack vector>', 'observed', 'active'),
--   ('<MALWARE_ASSERTION_UUID>', '<INCIDENT_UUID>', 'malware_family', '<named family>', 'observed', 'active'),
--   ('<GROUP_ASSERTION_UUID>', '<INCIDENT_UUID>', 'ransomware_group', '<named group>', 'observed', 'active'),
--   ('<CVE_ASSERTION_UUID>', '<INCIDENT_UUID>', 'exploited_cve', 'CVE-YYYY-NNNNN', 'observed', 'active'),
--   ('<CVE_LINK_ASSERTION_UUID>', '<INCIDENT_UUID>', 'cve', 'CVE-YYYY-NNNNN', 'observed', 'active'),
--   ('<ATTACK_ASSERTION_UUID>', '<INCIDENT_UUID>', 'mitre_technique', 'T1190 Exploit Public-Facing Application', 'inferred', 'active'),
--   ('<SYSTEMS_ASSERTION_UUID>', '<INCIDENT_UUID>', 'affected_systems', '<named system>', 'observed', 'active'),
--   ('<IMPACT_ASSERTION_UUID>', '<INCIDENT_UUID>', 'impact_notes', '<short impact statement>', 'observed', 'active'),
--   ('<SEVERITY_ASSERTION_UUID>', '<INCIDENT_UUID>', 'severity', '<critical|high|medium|low>', 'observed', 'active'),
--   ('<PEOPLE_ASSERTION_UUID>', '<INCIDENT_UUID>', 'affected_individuals', '<positive integer>', 'observed', 'active'),
--   ('<PEOPLE_NOTE_UUID>', '<INCIDENT_UUID>', 'affected_individuals_note', '<source qualifier>', 'observed', 'active');
-- MITRE mode is observed or inferred. Never invent an official equivalence.
-- Add a CVE only when the public incident report names it. A global KEV or NVD row is not a regional link.

INSERT INTO evidence (id, assertion_id, article_id, locator, stance, language) VALUES
  ('<EVIDENCE_UUID>', '<ASSERTION_UUID>', '<ARTICLE_UUID>', '<short locator such as publisher, date, and sentence topic>', 'support', '<LANG>');
  -- add one evidence row per assertion, including each optional assertion you kept

UPDATE incidents AS i SET public_code = v.code
FROM (VALUES
  ('<INCIDENT_UUID>'::uuid, '<INC-YYYY-NNNN>')
) AS v(id, code)
WHERE i.id = v.id;

UPDATE articles AS a SET public_code = v.code
FROM (VALUES
  ('<ARTICLE_UUID>'::uuid, '<RPT-YYYY-NNNN>')
) AS v(id, code)
WHERE a.id = v.id;
```

Slug rules: unique, `validate-data` pattern `^[A-Za-z0-9][A-Za-z0-9-]*[A-Za-z0-9]$`. UMD slugs may include mixed-case hash suffixes and consecutive hyphens. Reviewed slugs on current `main` are lowercase kebab-case plus a year, such as `changi-airport-2026`.

Allocate unused UUIDs. Do not reuse an id already present in `real-incidents.sql`.

## 5. Export, validate, test, and build

The static observatory is the publish path. These commands do not need LLM API keys.

```bash
cd apps/observatory
npm ci
npm run export-data
npm run validate-data
npm test
GITHUB_PAGES=1 npm run build
```

`npm test` re-exports JSON, runs `validate-data`, and runs the export, validator, taxonomy, public-code, and session tests. The exporter writes `incidents.json`, `markets.json`, `graph.json`, `timeline.json`, `sources.json`, and `meta.json`. `graph.json` includes weighted cross-category edges from co-occurrence on published incidents. `sources.json` comes from `sources/candidates.json`, `sources/health-check.json`, and the recorded UMD CISSM dataset. `validate-data` checks those crawl-source rows. The Pages build must set `GITHUB_PAGES=1` so `basePath` and `assetPrefix` resolve under `/cyber-observatory`.

Local `apps/web` verification, when PostgreSQL is already bootstrapped:

```bash
./scripts/verify.sh
```

After export, check `apps/observatory/public/data/meta.json` `incidentCount` and confirm new JPAC rows appear in `incidents.json` with the assigned codes, cited URLs, canonical tags, and null `affectedIndividuals` when unstated. The static JSON publishes JPAC markets only. A reviewed non-JPAC row can stay in `real-incidents.sql` so public codes remain stable, and it stays out of the published observatory JSON.

## 6. Pull request checklist

- Branch from current `main`. Open one pull request against `main`.
- Update `apps/web/data/real-incidents.sql` and re-export `apps/observatory/public/data/*.json`.
- Keep existing public codes stable. Add SQL `public_code` updates for new incidents and reports.
- Cite only approved, healthy sources or a reviewed public notice. Record unavailable and partial sources as gaps.
- Leave unstated actors, CVEs, ATT&CK terms, severity, and people counts empty.
- Run `npm test` and `GITHUB_PAGES=1 npm run build` in `apps/observatory`.
- Do not deploy from the agent session. Do not merge. GitHub Actions deploys Pages only after merge to `main`.
- Do not put generative-model credentials in GitHub Actions. Do not change repository visibility.
